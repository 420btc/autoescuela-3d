# Roadmap: experiencias 3D de autoescuela con coche profesional

## Objetivo

Convertir las 19 lecciones en experiencias 3D jugables con un coche profesional: recorrido, objetivos, escenario, eventos, evaluación y feedback. Los tests y exámenes actuales se mantienen como modo teórico.

## Estado actual

- [x] 19 temas con apuntes de los PDFs.
- [x] 236 preguntas, 205 apuntes y 26 señales.
- [x] Tests por tema, exámenes DGT de 30 preguntas y 27 aciertos.
- [x] Modo Señales al volante y práctica de frenada y STOP.
- [x] Escenarios 3D por tema con variantes por pregunta.
- [x] Atardecer, nubes y ambiente nocturno.
- [x] Coche profesional con conducción libre (low-poly detallado, circuito de prácticas, luces, intermitentes y 3 cámaras).
- [x] Motor de experiencias: objetivos, aros/checkpoints, preguntas y evaluación.
- [x] Una experiencia 3D por cada uno de los 19 temas (ruta de 4 aros con preguntas del tema).
- [ ] Escenario 3D específico por lección (T5 piloto en producción).
- [ ] Audio y progreso de la práctica libre.

## Fases

### Fase 0: arquitectura

- Definir el modelo de datos de una experiencia: tema, spawn, ruta, checkpoints, objetivos, props, eventos, éxito, fallo y feedback.
- Separar el código en módulos: coche, física, cámara, escenario, experiencias y UI.
- Decidir el estilo del coche y si se usa un modelo GLTF o uno procedural detallado.
- Mantener intactos los modos actuales (tests, exámenes, señales y frenada).

Criterio de aceptación: una escena de prueba con coche libre, HUD de velocidad y marcha, sin romper el juego actual.

### Fase 1: coche profesional y conducción

- [x] Modelo de coche detallado: carrocería, cabina, asientos, volante, salpicadero, faros, intermitentes, luces de freno, matrícula y ruedas.
- [x] Física arcade: aceleración, frenada, dirección, marcha atrás y freno de mano.
- [x] Cámaras: persecución, capó y cockpit.
- [x] Mandos: teclado y botones táctiles de acelerar, girar y frenar.
- [x] Luces: cortas, freno e intermitentes.
- [ ] Ampliar: luces de cruce/largas/antiniebla, claxon y suspensión visual.
- [ ] Audio: motor, claxon, intermitentes y neumáticos.

Criterio de aceptación: conducir, aparcar, marcha atrás, encender luces e intermitentes con sensación estable y fluida. **Cumplido en lo básico: práctica libre operativa.**

### Fase 2: motor de experiencias

- [x] Sistema de objetivos: llegar a los aros y detenerse dentro.
- [x] Checkpoints con flecha de ruta y pregunta al detenerse.
- [x] Evaluación: aciertos, fallos, repaso de fallos y 3 de 4 para superar.
- [x] Menú de experiencias por tema y acceso desde cada lección.
- [ ] Eventos de tráfico (semáforo, peatón, ciclista, camión, obras) dentro de cada ruta.
- [ ] HUD de lección con objetivo actual, progreso y avisos.
- [ ] Estrellas y desbloqueo de experiencias.
- [ ] Menú de lección: “Apuntes”, “Experiencia 3D” y “Test” (integrado en el panel de apuntes).

Criterio de aceptación: una lección piloto completa, con objetivo, recorrido, evaluación y feedback. **Cumplido con la ruta genérica; falta el escenario específico del T5.**

### Fase 3: producción de las 19 experiencias

| Tema | Experiencia 3D | Objetivo principal |
|---|---|---|
| T1 | Travesía, autopista y arcén | Circular por la vía correcta y distinguir carriles |
| T2 | Intersección con semáforos | Obedecer semáforos, agente y flecha auxiliar |
| T3 | Marcas viales | Respetar continua, discontinua, flechas y cebreado |
| T4 | Maniobras | Girar, cambiar de sentido y estacionar en batería |
| T5 | Túnel y avería | Detenerse, señalizar, apagar motor y salir |
| T6 | Adelantamiento | Adelantar camión/ciclista y volver a la derecha |
| T7 | Señales de peligro y prohibición | Identificar y obedecer señales |
| T8 | Obligación e información | Seguir obligaciones y carriles reservados |
| T9 | Arcén, VAO y reversible | Usar cada carril especial correctamente |
| T10 | Prioridad | Resolver intersecciones y estrechamientos |
| T11 | Documentos e ITV | Revisar los 4 papeles y pasar la ITV |
| T12 | Accidente | Aplicar PAS y señalizar la zona |
| T13 | Seguridad y carga | Revisar cinturón, sillita y carga |
| T14 | ADAS y eficiencia | Detectar peatón/ciclista y conducir eficiente |
| T15 | Velocidad | Adaptar la velocidad a la vía y al clima |
| T16 | Luces | Circular de noche, en túnel y con niebla |
| T17 | Alcohol, fatiga y sueño | Reconocer el riesgo y decidir no conducir |
| T18 | Distancias | Mantener distancia y frenar con seguridad |
| T19 | Motos y VMP | Convivir y adelantar con 1,5 m |

Orden de producción:

1. T5 como lección piloto.
2. Bloque A: T1-T5.
3. Bloque B: T6-T10.
4. Bloque C: T11-T15.
5. Bloque D: T16-T19.

Criterio de aceptación por lección: objetivo comprensible, recorrido completable, evaluación justa, feedback útil y funcionamiento en móvil.

### Fase 4: pulido

- Lluvia, niebla, viento y partículas.
- Audio ambiental y efectos.
- Interfaz de progreso y desbloqueo de lecciones.
- Accesibilidad y textos claros.
- Rendimiento en móvil.
- Guardado de progreso.

### Fase 5: calidad y mantenimiento

- Revisión de contenido contra los PDFs.
- Pruebas de cada experiencia en escritorio y móvil.
- Ajuste de dificultad.
- Corrección de fallos y nuevas preguntas.

## Reglas del proyecto

- No se construyen las 19 experiencias a la vez: primero el coche, después el motor de experiencias y después el piloto T5.
- Los tests y exámenes actuales no se eliminan.
- Cada experiencia debe poder completarse sin depender de la suerte.
- Cada lección debe tener un objetivo claro y un feedback concreto.

## Decisiones tomadas

- Coche procedural low-poly detallado (sin GLTF externo).
- Física arcade estable, más divertida que realista.
- Se empieza por el coche y la práctica libre; después el motor de experiencias y el piloto T5.

## Siguiente paso

Fase 2: motor de experiencias (objetivos, checkpoints, eventos y evaluación) y después la lección piloto T5 (túnel y avería).
