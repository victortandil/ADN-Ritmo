# ADN Ritmo

**Registrá tu Ritmo.** App para Android que registra cómo se mueve cada persona: elegís un ritmo, bailás unos segundos frente a la cámara y te llevás tu sello.

[Descargar la última versión](https://github.com/victortandil/ADN-Ritmo/releases/latest/download/ADN-Ritmo.apk) (Android 10 o más nuevo)

## Cómo está hecha

- `app/src/main/java`: contenedor de Android (cámara, galería, compartir, actualización).
- `app/src/main/assets/www`: la app. `musica.js` sintetiza las bases, `canciones.js`, `estilos.js` y `tempo.js` manejan la música propia, `cuerpo.js` detecta el cuerpo, `analisis.js` calcula los rasgos, `sello.js` dibuja la huella y `fantasma.js` compara dos bailes y `practica.js` guía el modo práctica. `versus.js` y `canal.js` son el modo versus, con Google Nearby (`Cercano.java`).
- `pruebas`: se corren solas en un Android emulado antes de publicar.

Para publicar una versión: subir `version.properties` (nombre y código), escribir `NOVEDADES.md` y mandar a `main`. GitHub compila, prueba y publica; la app avisa.

## Privacidad

Los videos y los movimientos se analizan y se guardan en el teléfono. La app no usa el micrófono y solo se conecta a GitHub para buscar versiones nuevas y, en el modo versus, directo al otro teléfono.

## Qué mide y qué no

Los rasgos describen un baile, no lo califican. Dos registros de la misma persona se parecen, pero no son idénticos: el sello **no sirve para identificar a nadie**.

## Recursos

| Recurso | Licencia |
|---|---|
| MediaPipe Tasks Vision y modelos Pose Landmarker y Hand Landmarker, de Google | Apache 2.0 |
| three.js r170 y meshoptimizer (`lib/tres.js`) | MIT |
| Bailarines 3D (`personajes/`): Nico, Ramos, Mateo y Lucía, del juego La Casa sin Luz, y el robot, aportados por el autor del repositorio | Origen y licencia por confirmar |
| Fluent Emoji, de Microsoft | MIT |
| Baloo 2 | OFL |
| Bases musicales y sonidos | Propios |
| Media3, de Google | Apache 2.0 |
| Nearby Connections (Servicios de Google Play) | Condiciones de Google |

## Animaciones para otros juegos

La sección **Animaciones** convierte un movimiento filmado en una animación de esqueleto (GLB, 30 cuadros por segundo). El archivo está hecho a la medida del personaje elegido y conserva los nombres originales de sus huesos, así que se aplica sobre ese mismo personaje en el juego:

```js
const g = await loader.loadAsync('saludo-nico.glb');
const mixer = new THREE.AnimationMixer(personaje);
mixer.clipAction(g.animations[0]).play();
// en cada cuadro: mixer.update(dt)
```

Para otro personaje hay que cargar su `.glb` en la app y exportar de nuevo. Sirven esqueletos humanos con nombres de Mixamo, Unreal, VRM, 3ds Max o Blender. Se animan también las muñecas y los dedos, si el modelo los tiene: los cinco, o los cuatro largos juntos cuando comparten un solo hueso. No se anima la cara.
