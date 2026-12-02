// Lugares del complejo RIU de Arena Gorda (Punta Cana).
// Coordenadas tomadas de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL).
// Para agregar o corregir un lugar: copia una línea y cambia nombre, coordenadas y categoría.
// Truco para sacar coordenadas: en Google Maps, mantén presionado un punto y copia los números.

window.CATEGORIES = [
  { id: 'playa',   emoji: '🏖️', name: 'Playa',          color: '#0284c7' },
  { id: 'piscina', emoji: '🏊', name: 'Piscinas',       color: '#0891b2' },
  { id: 'comer',   emoji: '🍽️', name: 'Comer',          color: '#c2410c' },
  { id: 'bares',   emoji: '🍹', name: 'Bares y café',   color: '#be185d' },
  { id: 'noche',   emoji: '🎶', name: 'Noche y shows',  color: '#7c3aed' },
  { id: 'agua',    emoji: '🛝', name: 'Parque acuático', color: '#2563eb' },
  { id: 'spa',     emoji: '💆', name: 'Spa',            color: '#9333ea' },
  { id: 'hotel',   emoji: '🏨', name: 'Recepciones',    color: '#15803d' },
  { id: 'salud',   emoji: '⚕️', name: 'Médico y tienda', color: '#dc2626' },
  { id: 'mios',    emoji: '⭐', name: 'Mis lugares',     color: '#ca8a04' },
];

window.PLACES = [
  // Playa
  { id: 'playa-bambu',  cat: 'playa', name: 'Playa frente al Riu Bambu', note: 'La más cerca de tu hotel', lat: 18.72290, lon: -68.45555 },
  { id: 'playa-macao',  cat: 'playa', name: 'Playa frente al Riu Palace Macao', note: 'Paseo corto por la orilla', lat: 18.72110, lon: -68.45385 },
  { id: 'playa-naiboa', cat: 'playa', name: 'Playa frente al Riu Palace Bávaro', note: 'Buen paseo por la arena', lat: 18.71890, lon: -68.45140 },
  { id: 'playa-arena',  cat: 'playa', name: 'Playa Arena Gorda (zona Iberostar)', note: 'Caminata larga, lleva agua y sombrero', lat: 18.71227, lon: -68.44917 },

  // Piscinas
  { id: 'pool-bambu',      cat: 'piscina', name: 'Piscina principal Riu Bambu', note: 'Junto al edificio del hotel', lat: 18.72275, lon: -68.45672 },
  { id: 'pool-bambu-mar',  cat: 'piscina', name: 'Piscina cerca del mar (Riu Bambu)', note: 'Entre el hotel y la playa', lat: 18.72220, lon: -68.45595 },
  { id: 'pool-norte',      cat: 'piscina', name: 'Piscina zona norte', note: 'Hacia el Riu Palace Punta Cana', lat: 18.72395, lon: -68.45753 },
  { id: 'pool-macao',      cat: 'piscina', name: 'Piscina Riu Palace Macao', note: 'Pregunta si tu plan la incluye', lat: 18.72070, lon: -68.45495 },
  { id: 'pool-naiboa',     cat: 'piscina', name: 'Piscina Riu Naiboa', note: 'Hotel vecino', lat: 18.71805, lon: -68.45523 },

  // Parque acuático (Splash Water World, junto al Riu Naiboa)
  { id: 'splash', cat: 'agua', name: 'Splash Water World', note: 'Parque acuático RIU · toboganes y piscinas · solo huéspedes RIU', lat: 18.71767, lon: -68.45690 },

  // Spa (RIU indica que los huéspedes del Riu Bambu usan el Renova Spa del Riu Palace Bávaro)
  { id: 'renova-spa', cat: 'spa', name: 'Renova Spa (Riu Palace Bávaro)', note: 'Masajes, belleza y baño de vapor. Al llegar, pregunte en recepción por la entrada', lat: 18.71816, lon: -68.45404 },
  { id: 'spa-bambu',  cat: 'spa', name: 'Spa del Riu Bambu (preguntar en recepción)', note: 'Algunas guías mencionan cabinas de masaje en el hotel. Lo lleva a la recepción', lat: 18.72268, lon: -68.45727 },

  // Comer (zona Riu Palace Bávaro, según OpenStreetMap)
  { id: 'krystal',    cat: 'comer', name: 'Restaurante Krystal', note: 'Zona Riu Palace Bávaro', lat: 18.71787, lon: -68.45347 },
  { id: 'kulinarium', cat: 'comer', name: 'Restaurante Kulinarium', note: 'Zona Riu Palace Bávaro', lat: 18.71797, lon: -68.45340 },
  { id: 'montecristo',cat: 'comer', name: 'Restaurante Montecristo', note: 'Zona Riu Palace Bávaro', lat: 18.71807, lon: -68.45319 },
  { id: 'geisha',     cat: 'comer', name: 'Restaurante Geisha (japonés)', note: 'Zona Riu Palace Bávaro', lat: 18.71777, lon: -68.45356 },
  { id: 'bambola',    cat: 'comer', name: 'Restaurante La Bámbola', note: 'Zona Riu Palace Bávaro', lat: 18.71771, lon: -68.45368 },
  { id: 'foodcourt',  cat: 'comer', name: 'Food Court', note: 'Comida rápida, zona Riu Palace Bávaro', lat: 18.71814, lon: -68.45310 },

  // Bares y café
  { id: 'poolbar-macao', cat: 'bares', name: 'Pool Bar Riu Palace Macao', note: 'Bar en la piscina', lat: 18.72065, lon: -68.45474 },
  { id: 'capuchino',     cat: 'bares', name: 'Café Capuchino', note: 'Café y postres', lat: 18.71764, lon: -68.45379 },
  { id: 'lobby-daiquiri',cat: 'bares', name: 'Lobby Bar Daiquiri', note: 'Zona Riu Palace Bávaro', lat: 18.71776, lon: -68.45394 },
  { id: 'la-plaza',      cat: 'bares', name: 'Bar La Plaza', note: 'Zona Riu Palace Bávaro', lat: 18.71840, lon: -68.45400 },
  { id: 'la-fiesta',     cat: 'bares', name: 'Bar La Fiesta', note: 'Zona Riu Palace Bávaro', lat: 18.71829, lon: -68.45390 },
  { id: 'sports-bar',    cat: 'bares', name: 'Sports Bar', note: 'Deportes en TV', lat: 18.71792, lon: -68.45409 },

  // Noche y shows
  { id: 'riu-party', cat: 'noche', name: 'Riu Party', note: 'Fiestas y espectáculos de noche', lat: 18.71987, lon: -68.45847 },
  { id: 'pacha',     cat: 'noche', name: 'Discoteca Pacha', note: 'Discoteca', lat: 18.71880, lon: -68.45571 },
  { id: 'mulato',    cat: 'noche', name: 'Galería de arte Mulato', note: 'Para pasear y mirar', lat: 18.72016, lon: -68.45415 },

  // Recepciones (lobbies)
  { id: 'lobby-bambu',  cat: 'hotel', name: 'Recepción Riu Bambu', note: 'Tu hotel', lat: 18.72268, lon: -68.45727 },
  { id: 'lobby-macao',  cat: 'hotel', name: 'Recepción Riu Palace Macao', note: 'Hotel vecino', lat: 18.72033, lon: -68.45552 },
  { id: 'lobby-naiboa', cat: 'hotel', name: 'Recepción Riu Naiboa', note: 'Hotel vecino', lat: 18.71762, lon: -68.45533 },
  { id: 'lobby-bavaro', cat: 'hotel', name: 'Recepción Riu Palace Bávaro', note: 'Hotel vecino', lat: 18.71810, lon: -68.45395 },
  { id: 'lobby-pc',     cat: 'hotel', name: 'Recepción Riu Palace Punta Cana', note: 'Hotel vecino', lat: 18.72331, lon: -68.45890 },

  // Médico y tienda
  { id: 'doctor',    cat: 'salud', name: 'Consultorio médico', note: 'Dentro del complejo RIU', lat: 18.71832, lon: -68.45692 },
  { id: 'scuba',     cat: 'salud', name: 'Scuba Caribe (excursiones)', note: 'Buceo y paseos en barco', lat: 18.72069, lon: -68.45380 },
  { id: 'starmarket',cat: 'salud', name: 'Starmarket (minimercado)', note: 'Bloqueador, snacks y más', lat: 18.71576, lon: -68.45352 },
  { id: 'farmacia',  cat: 'salud', name: 'Farmacia', note: 'Zona Iberostar, caminata larga', lat: 18.71435, lon: -68.45287 },
];

// Recomendaciones según la hora del día (ids de lugares)
window.SUGGESTIONS = [
  { from: 5,  to: 10, title: 'Buenos días ☀️', text: 'Una caminata por la playa con el fresco de la mañana', ids: ['playa-bambu', 'playa-macao', 'capuchino'] },
  { from: 10, to: 13, title: 'Media mañana 🌴', text: 'Hora de piscina (¡no olviden el bloqueador!)', ids: ['pool-bambu', 'splash', 'playa-bambu'] },
  { from: 13, to: 16, title: 'Mediodía 🍹', text: 'Algo fresco a la sombra', ids: ['poolbar-macao', 'foodcourt', 'pool-bambu'] },
  { from: 16, to: 19, title: 'Atardecer 🌅', text: 'Un paseo por la orilla y un café', ids: ['renova-spa', 'playa-naiboa', 'capuchino'] },
  { from: 19, to: 23, title: 'Buenas noches 🌙', text: 'Cena y espectáculo', ids: ['krystal', 'riu-party', 'lobby-daiquiri'] },
  { from: 23, to: 29, title: 'Ya es tarde 😴', text: 'De vuelta a descansar', ids: ['mi-habitacion', 'lobby-bambu'] },
];
