# Autoescuela 3D

Juego 3D lowpoly (TypeScript + Vite + three.js) para estudiar el teórico del permiso B.

```
npm install
npm run dev      # desarrollo en http://localhost:5173
npm run build    # comprueba tipos y genera dist/
```

- `src/questions.ts`: los 19 temas. Cada pregunta es `[enunciado, [A, B, C], índice correcto, explicación]`.
- `src/main.ts`: escena, menús (inicio > bloque > tema), lecciones, tests y exámenes.
- `src/style.css`: estilos de la interfaz.
