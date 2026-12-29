# Un planeta vacío

Un planeta vacío. Cada VIVO, un habitante. Al millón… la catástrofe.

`index.html` es la página publicada, en un solo archivo y con los datos del día.

`publico/` es el código de la página para los seguidores: el planeta de hoy y un buscador donde cada persona escribe su usuario de Instagram y ve a su personita, su función, su personalidad, su turno y lo que está haciendo ahora.

- `index.html`: la página. Se abre directamente en el navegador o se sube a cualquier alojamiento estático.
- `motor.js`: habitantes, turnos, personalidades y vínculos. El mismo usuario es siempre la misma personita.
- `planeta.js`: dibuja el planeta, siempre con el mismo encuadre.
- `planeta3d.js`: el planeta en 3D y en directo. Al buscar un usuario, la cámara vuela hasta su personita y la sigue.
- `cuerpo3d.js`: las personitas esculpidas en una sola malla con esqueleto, las copas de los árboles y las mantas.
- `optica.js`: la luz y la imagen: sombras suaves, dispersión interna, luz del borde, reflejo del mar, oclusión ambiental, contorno de tinta, niebla, resplandor y tono. La calidad baja sola si el aparato no llega; se puede fijar con `?calidad=alta`, `media` o `baja`.
- `vida3d.js`: mascotas, gestos entre personitas, barcos, globos, aves, lluvia y nieve.
- `sonido.js`: voces de las personitas y animales, generadas por código.
- `three.min.js`: biblioteca Three.js r149 (licencia MIT).
- `ficha.js`: la escena y la ficha de cada personita.
- `datos.js`: el estado del día. Ahora contiene datos de ejemplo.

## Censo cada pocos minutos

`herramientas/diario.mjs` cuenta cada pocos minutos a quienes han mandado VIVO (`herramientas/nombres.json`, solo semillas) y vuelve a generar `index.html`. Se enciende escribiendo `si` en `herramientas/encendido.txt`. Antes recoge los VIVO que llegan por mensaje (`herramientas/vivos.txt`). `herramientas/fuera.json` guarda a quien escribió sin seguir la cuenta: no cuenta.

`herramientas/contesta.mjs` contesta a quien ha escrito VIVO y sigue sin respuesta (`herramientas/respuestas.txt`: `si` o `no`). El resto de mensajes los contesta una persona.
