# Project instructions

- Do not create trivial helper files just to hold constants, schemas, or one-off exports.
- Prefer keeping code co-located in one area and next to the module that owns it.
- Add a separate file only when it is needed by multiple independent consumers, represents a clear boundary, or is explicitly requested.
- Before introducing a “shared” file, ask whether the logic can live in the existing owning module instead.
