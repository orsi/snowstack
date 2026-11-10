import { useEffect, useRef } from "react";

const MAX_FLAKES = 200;

const VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aSeed;

uniform vec2 uResolution;
uniform float uTime;

out vec2 vCorner;
out float vAlpha;

void main() {
  float depth = aSeed.y;
  float radius = 0.6 + depth * 1.8;
  float fallSpeed = 10.0 + depth * 30.0;
  float driftSpeed = 1.5 + depth * 8.0;
  float swayAmplitude = 6.0 + depth * 18.0;
  float sway = sin(uTime * (0.5 + aSeed.w * 1.2) + aSeed.w * 6.2831) * swayAmplitude;
  float gust = sin(uTime * 0.4) * 16.0 + sin(uTime * 0.17 + 1.7) * 9.0;
  float margin = 24.0;
  float spanX = uResolution.x + margin * 2.0;
  float spanY = uResolution.y + margin * 2.0;

  float x = mod(aSeed.x * uResolution.x + uTime * driftSpeed + gust + sway, spanX) - margin;
  float y = mod(aSeed.z * uResolution.y + uTime * fallSpeed, spanY) - margin;

  vec2 clip = vec2(x / uResolution.x, y / uResolution.y) * 2.0 - 1.0;
  clip.y = -clip.y;

  float size = radius * 1.8;
  vec2 offset = aCorner * size;
  vec2 clipOffset = vec2(offset.x / uResolution.x, -offset.y / uResolution.y) * 2.0;

  gl_Position = vec4(clip + clipOffset, 0.0, 1.0);
  vCorner = aCorner;
  vAlpha = 0.25 + depth * 0.5;
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vCorner;
in float vAlpha;

out vec4 outColor;

void main() {
  float distanceFromCenter = length(vCorner);
  float alpha = (1.0 - smoothstep(0.1, 1.0, distanceFromCenter)) * vAlpha;
  if (alpha <= 0.002) {
    discard;
  }
  outColor = vec4(0.839, 0.918, 0.973, alpha);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type);
  if (!shader) return null;

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;

  console.warn("[snowfall] Shader compile failed", gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

/**
 * WebGL snowfall for use as a background layer. Flake motion, wind, and
 * depth-based parallax all run in the vertex shader, so the CPU only uploads a
 * time uniform and issues one instanced draw call per frame.
 */
export function Snowfall({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    });
    if (!gl) return;

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragmentShader = compileShader(
      gl,
      gl.FRAGMENT_SHADER,
      FRAGMENT_SHADER,
    );
    if (!vertexShader || !fragmentShader) return;

    const program = gl.createProgram();
    if (!program) return;

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn(
        "[snowfall] Program link failed",
        gl.getProgramInfoLog(program),
      );
      gl.deleteProgram(program);
      return;
    }

    const vao = gl.createVertexArray();
    const quadBuffer = gl.createBuffer();
    const seedBuffer = gl.createBuffer();
    if (!vao || !quadBuffer || !seedBuffer) {
      if (vao) gl.deleteVertexArray(vao);
      if (quadBuffer) gl.deleteBuffer(quadBuffer);
      if (seedBuffer) gl.deleteBuffer(seedBuffer);
      gl.deleteProgram(program);
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    gl.useProgram(program);
    gl.bindVertexArray(vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const seeds = new Float32Array(MAX_FLAKES * 4);
    for (let index = 0; index < seeds.length; index += 1) {
      seeds[index] = Math.random();
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.disable(gl.DEPTH_TEST);

    const resolutionLocation = gl.getUniformLocation(program, "uResolution");
    const timeLocation = gl.getUniformLocation(program, "uTime");

    let width = 0;
    let height = 0;
    let flakeCount = 0;
    let frame = 0;
    let previous = 0;
    let elapsed = 0;

    const render = (time: number) => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(timeLocation, time);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flakeCount);
    };

    const animate = (now: number) => {
      if (!previous) previous = now;
      const delta = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      elapsed += delta;

      render(elapsed);
      frame = window.requestAnimationFrame(animate);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (nextWidth === width && nextHeight === height) return;

      width = nextWidth;
      height = nextHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolutionLocation, width, height);

      flakeCount = Math.round(
        Math.min(MAX_FLAKES, Math.max(40, (width * height) / 8000)),
      );

      if (reduceMotion) render(elapsed);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        return;
      }

      if (!reduceMotion && !frame) {
        previous = 0;
        frame = window.requestAnimationFrame(animate);
      }
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    document.addEventListener("visibilitychange", handleVisibility);

    resize();
    if (!reduceMotion) {
      frame = window.requestAnimationFrame(animate);
    }

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      if (frame) window.cancelAnimationFrame(frame);
      gl.bindVertexArray(null);
      gl.deleteBuffer(quadBuffer);
      gl.deleteBuffer(seedBuffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
