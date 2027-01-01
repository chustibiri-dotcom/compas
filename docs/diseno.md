# Compás: qué es y cómo está hecha

Una mesa de loops para iPhone y iPad. Tocas cuadros de colores y todo entra a compás y afinado con lo demás. Es una web que se instala en la pantalla de inicio y funciona sin conexión. No tiene servidor: los temas, las grabaciones y las claves se quedan en el dispositivo.

## Para quién y para qué

Para hacer música con los dedos sin saber música: montar una base, soltar samples, jugar con efectos, grabar la voz encima y compartir el resultado. Si algo puede sonar mal por no saber, la app lo evita (la afinación y el compás son cosa suya).

## Qué hace

- **Rejilla** de seis filas (batería, percusión, bajo, acordes, melodía y voz) por ocho columnas. Un loop entra en el compás siguiente; uno por fila. El número de arriba lanza la columna entera.
- **Seis estilos** ya montados: lo-fi, house, reguetón, funk, reggae y hip hop. Se pueden mezclar. El hip hop viene en nueve tipos: clásico, jazz, soul, Costa Oeste, vieja escuela, trap, drill, phonk y flamenco.
- **Tempo, tono y aire**: al cambiarlos, todos los loops se rehacen y siguen encajando.
- **Hacer loops**: marcando casillas, tocando los samples, con la voz, con IA, buscando en bancos o desde un archivo.
- **Samples** que se sueltan al instante y **efectos** que duran mientras se aprietan.
- **Voz**: se graba a compás y se puede afinar, hacer robot, grave, aguda, coro, eco o radio. La toma original se guarda siempre.
- **Con IA (Venice)**: loops, samples, frases y bases enteras; el precio se ve antes de crear, el modelo se puede elegir y se pueden pedir varias versiones y quedarse con una.
- **Frases** en español o en inglés: se elige cómo se dicen (de una lista o escribiéndolo), el acento y la voz, y si van a un pad o a la fila de Voz.
- **Grabar** lo que se toca y compartirlo como audio. Varios temas guardados y copia para llevarlos a otro dispositivo.

## Decisiones

- **Los loops de fábrica son partituras, no grabaciones.** Se escriben con grados de la escala y del acorde y la app los toca con instrumentos muestreados o sintetizados. Así cualquier loop encaja en cualquier tema, tempo y tono, y se puede abrir y cambiar.
- **Un estilo puede tener tipos.** Cada tipo es un estilo completo (sus loops, su tema y sus samples) que dice a qué familia pertenece; en pantalla se elige primero la familia y después el tipo. Los nombres internos de los loops no cambian nunca, porque los temas guardados los buscan por ellos.
- **Compases exactos.** Cada compás dura un número entero de muestras, igual para todas las filas; los finales de las notas se pliegan al principio del loop. Nada se desplaza por mucho que suene.
- **Una progresión de cuatro acordes por tema** («aire»). Bajo, acordes y melodía la siguen, y las notas largas de la melodía van siempre a una nota del acorde.
- **El micrófono solo se abre mientras se graba**: con él abierto, iOS baja y empeora lo que suena. Con auriculares se oye la música; sin ellos, la app la calla y marca el compás en pantalla. El retraso se mide y se corrige.
- **Volúmenes igualados por sonoridad**: cada loop sale a la sonoridad de su fila, también los grabados, buscados o creados.
- **Los samples suenan al apoyar el dedo**, sin esperar al compás (en *Ajustes* se puede pedir que esperen). iOS solo deja despertar el audio al soltar el dedo, así que el primer toque suena entonces.
- **Encargar a la IA cuesta dinero**: el recibo se guarda antes de esperar y un encargo nunca se repite solo. Si se cierra la app, al volver se recoge lo ya pagado.
- **El modelo lo elige quien crea.** La lista sale de Venice en cada momento y la app solo pone el orden y una nota de los que conoce. A cada uno se le pide solo lo que admite (Venice rechaza la petición si sobra un campo) y, si no cierra el loop él mismo, se le piden cuatro compases y unos segundos más, y se corta al llegar. Si la lista no llega, se usa el recomendado; nunca se cambia por su cuenta un modelo elegido.
- **Solo se ofrece lo que se cumple.** De cada modelo de voz se sabe en qué idiomas habla, qué voces tiene y si hace caso a cómo decir las cosas (`js/voices.js`). Las maneras y los acentos se han elegido escuchando los resultados: un acento sale si se dice de dónde es quien habla y qué hace con los sonidos, delante de la manera; pedir «con acento de…» no basta. Sin decir nada, el español sale latino, así que por defecto se pide de Madrid.
- **La frase no la toca nadie.** El modelo de texto solo traduce si hace falta y convierte en una indicación la manera que se ha escrito. Si la traducción falla, se dice y no se cobra: mejor que oírla en el idioma que no era.
- **Las versiones se prueban en su sitio.** Lo que llega se pone en el pad o en la fila y suena; elegir otra lo cambia ahí mismo, y al cerrar se quedan solo la elegida y lo que había (con *Deshacer*).
- **Todo lo que se graba, se busca o se crea pasa por el mismo camino**: se mide su tempo y su tonalidad, se estira o se corta a compases justos y se iguala de volumen.
- Instrumentos y samples libres (CC0, CC BY y MIT, con su crédito en *Ajustes*). De lo hecho con IA, dentro de la app solo van frases cortas de Kokoro, que es libre. Lo que se crea con Venice es de quien lo crea y no se reparte con la app.

## Piezas

| Archivo | Se ocupa de |
| --- | --- |
| `js/theory.js` | escalas, aires, acordes y qué nota toca cada grado |
| `js/patterns.js`, `js/editor.js` | leer y escribir partituras de 16 casillas por compás; lo que se ve y se toca al editarlas |
| `js/loops/` | los loops de serie |
| `js/sounds.js`, `js/instruments.js`, `js/pads.js` | con qué se toca cada loop y qué samples trae cada estilo |
| `js/dsp.js`, `js/synths.js`, `js/render.js` | convertir partituras en audio |
| `js/stretch.js`, `js/analyze.js` | cambiar duración y tono de un audio; adivinar su tempo y tonalidad |
| `js/voice.js`, `js/take.js`, `js/mic.js` | efectos de voz, tomas de compases justos y micrófono |
| `js/kitchen.js`, `js/worker.js`, `js/cook.js`, `js/parts.js` | preparar loops en otro hilo, sin parar la pantalla |
| `js/engine.js`, `js/clock.js`, `js/live.js` | reloj, filas, samples y efectos; qué suena y qué entra en el compás siguiente |
| `js/listen.js`, `js/tap.js`, `js/session.js`, `js/mp3.js`, `js/press-worker.js` | grabar lo que se toca y dejarlo en MP3 |
| `js/songs.js`, `js/library.js`, `js/samples.js`, `js/store.js`, `js/backup.js` | temas, samples propios, deshacer, guardado y copias |
| `js/table.js`, `js/places.js`, `js/shelf.js` | poner, mover y quitar cosas; dónde cae lo nuevo; samples a mano para sonar al instante |
| `js/venice.js`, `js/ai.js`, `js/models.js`, `js/maker.js` | encargos a Venice: qué modelos hay, qué se pide, cuánto cuesta y recogerlo |
| `js/voices.js` | frases: idiomas, voces, acentos y maneras de decirlas, y cómo se le pide a cada modelo |
| `js/banks.js`, `js/finder.js`, `js/translate.js`, `js/importer.js` | buscar en bancos de sonidos en español y convertir lo encontrado en loop o sample |
| `js/offline.js`, `sw.js` | funcionar sin conexión |
| `js/press.js`, `js/preview.js` | cuándo un toque lanza un sonido; oír un resultado antes de añadirlo |
| `js/pcm.js`, `js/decode.js`, `js/icons.js` | cálculos sobre audio, abrir archivos de audio y elegir el dibujo de un sample |
| `js/app.js` | unir las piezas y arrancar |
| `js/ui/` | pantallas. Crear con IA es `crear.js`, con `frase.js` (las frases), `modelos.js` (elegir el modelo) y `versiones.js` (probar y quedarse con una) |
| `herramientas/` | servidor para probar, oír loops en WAV y preparar la versión sin conexión |
