# Guía Riu Bambu 🌴

App web (PWA) para caminar por el complejo RIU de Arena Gorda, en Punta Cana. Recomienda lugares según la hora y guía a pie con voz, vibración y una flecha: «En 10 metros, gire a la derecha».

No necesita servidor: es HTML, CSS y JS estático, y funciona sin internet una vez abierta (el mapa de fondo solo se ve en las zonas ya cargadas).

## Instalar en Android (para papá y mamá)

1. Abrir el enlace en **Chrome**.
2. Tocar **📍 Activar mi ubicación** → **Mientras se usa la app** → dejar **Ubicación precisa** activada.
3. Tocar el botón azul **📲 Poner esta app en mi pantalla de inicio** → **Instalar**.
   Si el botón no aparece: menú **⋮** de Chrome → **Agregar a la pantalla principal** → **Instalar**.
4. Ya en el hotel, desde la habitación: **🛏️ Estoy en mi habitación: guardarla**.

Recomendación: abrirla una vez con WiFi antes del viaje, para que quede guardada.

## Cómo funciona

- **Rutas a pie**: `graph.json` es la red de caminos peatonales del complejo, sacada de OpenStreetMap, más un camino por la playa paralelo a la orilla. La ruta se calcula dentro del celular, sin internet.
- **Flecha**: usa la brújula del celular y apunta hacia dónde caminar. Si el punto de partida o el destino quedan lejos de cualquier camino, pasa a modo «Camine hacia la flecha», en línea recta.
- **Recalcula** la ruta si la persona se aleja más de ~30 m del camino.
- **Mis lugares**: se guardan solo en ese celular (`localStorage`).

## Editar lugares

Todo está en `places.js`: nombre, categoría y coordenadas. Para sacar las coordenadas de un punto, mantenerlo presionado en Google Maps y copiar los números.

Las ubicaciones vienen de OpenStreetMap y pueden variar unos metros. Los restaurantes con nombre que aparecen en el mapa están en la zona del Riu Palace Bávaro; conviene preguntar en recepción cuáles incluye el plan del Riu Bambu y guardar los que usen con **⭐ Guardar este lugar**.

## Regenerar la red de caminos

```bash
python3 tools/build_graph.py   # usa tools/osm-ways.json y tools/osm-coast.json
node tools/check.js            # verifica que todos los lugares se alcancen a pie
```

## Probar en el computador

```bash
python3 -m http.server 5178
```

Abrir `http://localhost:5178/?debug`. Con `?debug`, `window.__guia` expone el estado para simular posiciones GPS.

Datos de mapa © colaboradores de OpenStreetMap (ODbL). Imágenes satelitales © Esri.
