// Los ritmos de la app: nombre, tempo y las dos tintas con las que se imprime su afiche.
export const RITMOS = [
  { id: 'cumbia', n: 'Cumbia', bpm: 94, a: '#FF3D7F', b: '#FFB300' },
  { id: 'cuarteto', n: 'Cuarteto', bpm: 144, a: '#FF5A1F', b: '#FFE14A' },
  { id: 'reggaeton', n: 'Reggaetón', bpm: 93, a: '#8F6BFF', b: '#FF6FB5' },
  { id: 'trap', n: 'Trap', bpm: 70, a: '#5C8DFF', b: '#C9A2FF' },
  { id: 'salsa', n: 'Salsa', bpm: 176, a: '#FF4B3A', b: '#FF9BC4' },
  { id: 'bachata', n: 'Bachata', bpm: 126, a: '#17B8A6', b: '#B8F06A' },
  { id: 'house', n: 'House', bpm: 124, a: '#23B5F5', b: '#7DF0C0' },
  { id: 'funk', n: 'Funk', bpm: 106, a: '#F2A900', b: '#7FD957' },
  { id: 'rock', n: 'Rock', bpm: 132, a: '#FF6A5A', b: '#C9CED6' },
  { id: 'pop', n: 'Pop', bpm: 116, a: '#FF7AC8', b: '#8FD8FF' },
  { id: 'soft', n: 'Soft', bpm: 76, a: '#A9B8FF', b: '#FFD3E2' },
  { id: 'dance', n: 'Dance', bpm: 128, a: '#3DE0FF', b: '#D58BFF' },
  { id: 'techno', n: 'Techno', bpm: 134, a: '#5CF2C2', b: '#7FA0FF' },
  { id: 'disco', n: 'Disco', bpm: 118, a: '#FFC83D', b: '#FF7FD0' },
  { id: 'hiphop', n: 'Hip hop', bpm: 92, a: '#FF9A3D', b: '#B7A6FF' },
  { id: 'merengue', n: 'Merengue', bpm: 150, a: '#FFD23D', b: '#FF6F61' },
  { id: 'reggae', n: 'Reggae', bpm: 76, a: '#5BD66B', b: '#FFE14A' },
  { id: 'tango', n: 'Tango', bpm: 124, a: '#FF5C6C', b: '#D9B8A0' },
  { id: 'folklore', n: 'Folklore', bpm: 112, a: '#7CC7FF', b: '#FFF0A8' },
  { id: 'caminata', n: 'Caminata', bpm: 108, a: '#9FB3C8', b: '#F3D9C9', d: 'Caminá en el lugar, como caminás siempre' },
];
export const ritmo = id => RITMOS.find(r => r.id === id);
