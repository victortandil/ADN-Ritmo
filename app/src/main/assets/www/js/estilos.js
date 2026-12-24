// A qué estilo pertenece una canción, mirando lo escrito: género, carpeta, nombre y artista.
const llano = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_.\-–/|()[\]]+/g, ' ').replace(/['’`´]/g, '').replace(/\s+/g, ' ');
const PALABRAS = [['cuarteto', /\b(cuartetos?|cuartetazo|cuartetero|tunga)\b/], ['bachata', /\bbachat(a|as|ero|azo)\b/], ['cumbia', /\b(cumbi(a|as|on|ero|era|ton)|villera|tropical)\b/], ['reggaeton', /\b(regg?a?et+on|regg?ueton|regeton|reguet+on|reggaeton(es)?|perreo|dembow|rkt|urbano latino|latin urban)\b/], ['trap', /\b(trap|hip ?hop|rap|drill)\b/], ['salsa', /\b(salsas?|timba|guaguanco|son cubano|salsero)\b/], ['house', /\b(house|techno|electronica?|electro|edm|trance|dance)\b/], ['funk', /\b(funk|funky|soul|disco)\b/]];
const ARTISTAS = {
  cuarteto: 'la mona jimenez|carlitos jimenez|rodrigo bueno|el potro|ulises bueno|la konga|la k onga|q lokura|qlokura|jean carlos|walter olmos|damian cordoba|la barra|banda xxi|sabroso|tru la la|chebere|la fiesta|euge quevedo|la banda de carlitos|dale q va|monada|cuarteto leo|gary el angel',
  cumbia: 'los palmeras|damas gratis|gilda|rafaga|amar azul|antonio rios|karina la princesita|la delio valdez|pibes chorros|yerba brava|nestor en bloque|sombras|rombai|marama|los angeles azules|amar y yo|agapornis|la nueva luna|grupo sombras|mala fama|el polaco|dalila|leo mattioli|mario luis|los del fuego|pablo lescano|la champions liga|ke personajes|los totora|grupo cali|supermerk2|flor de piedra|celso pina|onda sabanera|grupo red|uriel lozano|trinidad|los charros|el dipy|jimmy y su combo negro',
  reggaeton: 'daddy yankee|bad bunny|don omar|wisin|yandel|karol g|maluma|ozuna|j balvin|nicky jam|maria becerra|rauw alejandro|plan b|zion|tego calderon|ivy queen|feid|tito el bambino|arcangel|farruko|sech|manuel turizo|hector el father|calle 13|emilia mernes|la joaqui|callejero fino|l gante|sebastian yatra|chencho corleone|myke towers',
  trap: 'duki|ysy a|neo pistea|eladio carrion|trueno|khea|anuel|cazzu|wos|lit killah|paulo londra|bhavi|modo diablo|travis scott|migos|future|kendrick lamar|drake|eminem|50 cent|bizarrap|milo j|ca7riel|noriel|bryant myers',
  salsa: 'marc anthony|hector lavoe|ruben blades|celia cruz|el gran combo|oscar d ?leon|willie colon|joe arroyo|grupo niche|gilberto santa rosa|frankie ruiz|eddie santiago|la fania|fania all stars|jerry rivera|victor manuelle|tito puente|sonora poncena|cheo feliciano|ismael rivera|los van van|tito nieves|rey ruiz|la 33|tito rojas|lalo rodriguez',
  bachata: 'romeo santos|aventura|prince royce|monchy|frank reyes|toby love|xtreme|antony santos|zacarias ferreira|raulin rodriguez|joe veras|luis vargas|daniel santacruz|dani j|grupo extra|yoskar sarante|elvis martinez|kiko rodriguez',
  house: 'david guetta|fisher|calvin harris|daft punk|hernan cattaneo|swedish house mafia|avicii|tiesto|deadmau5|martin garrix|disclosure|carl cox|black coffee|solomun|bob sinclar|erick morillo|robin schulz|fatboy slim|the chemical brothers|peggy gou|fred again|mark knight|michel cleis|claptone|purple disco machine',
  funk: 'james brown|earth wind|bruno mars|jamiroquai|chic|kool the gang|kool & the gang|illya kuryaki|parliament|funkadelic|sly the family|stevie wonder|the meters|tower of power|vulfpeck|rick james|nile rodgers|the jacksons|michael jackson|bee gees|los pericos|average white band|bootsy collins|kc and the sunshine|donna summer',
};
const RA = Object.entries(ARTISTAS).map(([k, t]) => [k, new RegExp(`\\b(${t.replace(/&/g, '')})\\b`)]);
/** { genero, carpeta, nombre, titulo, artista } → { estilo, por } o null */
export function porTexto(d) {
  const pal = t => { t = llano(t).replace(/&/g, ''); const r = PALABRAS.find(([, x]) => x.test(t)); return r && r[0]; }, art = t => { t = llano(t).replace(/&/g, '').replace(/\s+/g, ' '); const r = RA.find(([, x]) => x.test(t)); return r && r[0]; }; let e;
  if ((e = pal(d.genero))) return { estilo: e, por: 'por su etiqueta de género' };
  if ((e = pal((d.carpeta || '').split('/').reverse().join(' ')))) return { estilo: e, por: 'por la carpeta' };
  if ((e = art(d.artista) || art(d.nombre))) return { estilo: e, por: 'por el artista' };
  if ((e = pal(d.nombre) || pal(d.titulo))) return { estilo: e, por: 'por el nombre' };
  return null;
}
/** "Artista - Tema.mp3" → nombre prolijo para mostrar */
export const limpio = (n, t, a) => (t && a ? `${t}, de ${a}` : t || (n || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').replace(/\s*[([](official|video|audio|lyrics?|letra|en vivo|hd|hq|visualizer)[^)\]]*[)\]]/gi, '').trim() || 'Sin título').slice(0, 90);
