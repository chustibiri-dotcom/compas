# Compás

Una mesa de loops para iPhone y iPad. Se tocan cuadros de colores y todo entra a compás y afinado con lo demás.

![Compás en un iPad y en un iPhone](docs/compas.png)

- **322 loops de serie** en seis estilos: lo-fi, house, reguetón, funk, reggae y hip hop. Se mezclan entre ellos.
- **Hip hop de nueve tipos:** clásico, jazz, soul, Costa Oeste, vieja escuela, trap, drill, phonk y flamenco. Cada uno trae su batería, sus instrumentos, su tema y sus samples.
- **Tempo y tono:** al cambiarlos, cambian todos los loops a la vez.
- **Samples y efectos:** 16 samples por tema y ocho efectos que duran mientras se aprietan.
- **Voz:** se graba encima de la música y se convierte en un loop, con ocho efectos.
- **Frases habladas** en español o en inglés: veinte maneras de decirlas, o la que escribas («como un pirata cansado»), con el acento y la voz que elijas (con Venice).
- **Loops propios:** marcando casillas, tocando los samples, buscando en bancos de sonidos, desde un archivo o con IA (Venice).
- **Grabar** lo que se toca y compartirlo en MP3.

## Ponerla en el iPhone y el iPad

La app es una web. Hace falta que esté publicada en una dirección `https://`.

### 1. Publicarla en GitHub Pages (una sola vez)

1. En este repositorio: *Settings → Pages → Build and deployment → Deploy from a branch*, rama `main`, carpeta `/ (root)` y *Save*.
2. A los pocos minutos estará en <https://chustibiri-dotcom.github.io/compas/>.

### 2. Instalarla (en cada dispositivo)

1. Abre esa dirección en Safari.
2. Toca *Compartir* y *Añadir a pantalla de inicio*.
3. Ábrela desde el icono.

Instálala **antes** de hacer temas o poner claves: lo que se guarda en Safari no pasa a la app instalada.
La primera vez déjala abierta un minuto con wifi. Guarda unos 17 MB y después funciona sin conexión.

## Uso

| Quiero… | Cómo |
|---|---|
| Que suene un loop | Toca su cuadro. Entra al empezar el compás siguiente y sustituye al que sonaba en su fila. Si lo tocas otra vez, para |
| Cambiar todo de golpe | Toca el número de arriba: lanza la columna entera |
| Cambiar de estilo, abrir o copiar un tema | Toca el nombre del tema. *Hip hop* se despliega para elegir el tipo |
| Ver o cambiar un loop | Mantenlo pulsado, o toca el lápiz y luego el loop |
| Cambiar un sample | Mantenlo pulsado |
| Hacer un loop nuevo | *+ Loop*, o toca un hueco vacío |
| Grabar la voz | *Voz*. Cuenta cuatro y graba los compases que elijas |
| Que diga una frase | *+ Loop → Con IA → Frase*. Escríbela, elige cómo la dice y toca *Crear*. Si eliges *Inglés* y la escribes en español, la traduce. En *¿Dónde va?* decides si es un sample o un loop de la fila de Voz |
| Elegir entre varias versiones | Al crear un sample o una frase, suena al llegar. *Otra versión* hace otra, y te quedas con la que quieras. *Lo de antes* deja el pad como estaba |
| Repetir algo hecho con IA | Mantenlo pulsado y toca *Otra versión con IA*: se abre como lo pediste |
| Subir o bajar una fila | *Volumen*. El dibujo de cada fila la silencia |
| Guardar lo que toco | *Grabar*. La toma queda en *Temas*, y desde ahí se comparte |
| Pasar mis temas al iPad | *Ajustes → Guardar copia*, envíala por AirDrop, y en el iPad *Ajustes → Cargar copia* |

### Para grabar la voz

- **Con auriculares** se oye la música mientras cantas. Activa *Llevo auriculares*. Mejor con cable: por Bluetooth el sonido llega tarde.
- **Sin auriculares** la app calla la música, para que no se cuele por el micrófono, y marca el compás en pantalla.
- Si la voz queda siempre un poco tarde o pronto, ajústalo en *Ajustes → Retraso del micrófono*.
- Mientras el micrófono está abierto, el iPhone baja el volumen y suena peor. Al terminar vuelve a lo normal.

### Si no se oye

1. Sube el volumen con los botones laterales mientras suena algo y mira si hay un altavoz Bluetooth conectado.
2. Si has activado *Mezclar con otras apps*, el modo silencio del iPhone también calla esta app.
3. Cierra la app del todo y ábrela otra vez.

## Las claves

Las dos son opcionales y se ponen en *Ajustes*. Se guardan solo en ese dispositivo, viajan únicamente a su servicio y no entran en las copias.

**Venice** (para crear con IA)
1. Entra en [venice.ai → Ajustes → API](https://venice.ai/settings/api).
2. Crea una clave de tipo *Inference Only* con un **límite de gasto** (*Epoch Consumption Limits*). Así, si alguien la consiguiera, el daño tiene tope.
3. Pégala en la app. Con los modelos recomendados, un loop cuesta 2 o 3 céntimos de dólar; un sample, 1; una frase, menos de 1; una base de uno o dos minutos, de 3 a 5 (diciembre de 2026). La app enseña el precio antes de crear.

Lo que crees es para tu uso, y cada modelo tiene sus condiciones. Las [de ElevenLabs](https://elevenlabs.io/creative-terms), por ejemplo, no permiten repartir los sonidos sueltos ni en colecciones, así que **no los subas a este repositorio**.

**Elegir el modelo de IA**: está abajo del todo en *Con IA → Modelo*. Cada uno sale con su precio y con lo que hace mejor, y la app recuerda tu elección para loops, samples, frases y bases por separado. La lista es la que Venice ofrece en ese momento: si añade un modelo que sirva, aparece solo.

| Para | Recomendado | También |
| --- | --- | --- |
| Loops | ElevenLabs Sound Effects | Sonilo Music, Stable Audio, ElevenLabs Music |
| Samples | ElevenLabs Sound Effects | Sonilo Sound Effects, MMAudio, Stable Audio |
| Frases | Gemini 3.8 Flash TTS | ElevenLabs (cinco), MiniMax Speech, xAI, Gradium y Kokoro. Solo en inglés: Qwen 3, Inworld y Chatterbox |
| Bases | ACE-Step 1.5 | Lyria 3 Pro, Sonilo Music, MiniMax Music, Stable Audio, ElevenLabs Music |

Antes, un modelo de texto pequeño (DeepSeek Flash o Gemma) convierte lo que escribes en una petición para el otro. Cuesta menos de una décima de céntimo y no hay que elegirlo. En las frases solo se le pregunta si hay que traducirla o si has escrito tu propia manera de decirla.

**Cómo dicen las frases los modelos**: Gemini hace caso a casi todo, también a lo que escribas y a los acentos. ElevenLabs v3 y v4 entienden las maneras más comunes. Los demás leen a su manera, y la app no enseña lo que no van a cumplir. Rapear, de momento, sale a ratos.

**Freesound** (gratis, para uso personal)
1. Crea una cuenta en [freesound.org](https://freesound.org/home/register/).
2. Pide una clave en [freesound.org/apiv2/apply](https://freesound.org/apiv2/apply).
3. Copia el código de la columna *Client secret/Api key* y pégalo en la app.

Todas las páginas de `chustibiri-dotcom.github.io` comparten origen: si publicas ahí otra web tuya, esa web podría leer lo que guarda esta. No publiques en esa cuenta código de terceros que no conozcas.

## Para quien toque el código

Sin compilación ni dependencias: HTML, CSS y módulos de JavaScript. El porqué de cada decisión está en [docs/diseno.md](docs/diseno.md).

```sh
npm start           # http://localhost:8080
npm test            # lógica y sonido (Node 22 o posterior)
npm run e2e         # la app entera en Chromium; necesita Playwright
npm run preparar    # obligatorio antes de publicar un cambio: actualiza la versión sin conexión
```

Los loops de serie son partituras de texto en `js/loops/`. Para oírlos sin abrir la app:

```sh
node herramientas/oir.mjs salida.wav lofi-bateria-1 lofi-bajo-1
```

## Créditos

Los loops están escritos para esta app. Los tocan instrumentos grabados por otras personas, recortados e igualados de volumen:

- **Piano eléctrico:** samples are from (or based on) jRhodes3d - https://github.com/sfzinstruments/jlearman.jRhodes3d, de Jeffrey Learman, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Bajo, contrabajo, guitarras y varias percusiones (CC0):** [Karoryfer Samples](https://www.karoryfer.com/karoryfer-samples): [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass), [Meatbass](https://github.com/sfzinstruments/karoryfer.meatbass), [Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar), [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars) y [Gogodze Phu Vol I](https://github.com/sfzinstruments/karoryfer.gogodze-phu-vol-i).
- **Guitarra española (CC0):** [Spanish Classical Guitar](https://github.com/freepats/spanish-classical-guitar), de FreePats.
- **Pianos, arpa, saxo, armónica, kalimba, vibráfono, marimba, cajón, campanas y percusión (CC0):** [Versilian Community Sample Library](https://github.com/sgossner/VCSL).
- **Cuerdas, metales, trompeta con sordina y flauta (CC0):** [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE).
- **Baterías (CC0):** [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums), [Big Rusty Drums](https://github.com/sfzinstruments/karoryfer.big-rusty-drums) y samples de [Sonic Pi](https://github.com/sonic-pi-net/sonic-pi). El resto, sintetizadas para esta app.
- **Coros, golpe de orquesta, castañuelas, vibraslap y scratch:** [Fluid R3](https://packages.ubuntu.com/source/noble/fluid-soundfont), © 2000-2002, 2008 Frank Wen, 2008 Toby Smithe, [licencia MIT](instrumentos/LICENSE-fluid-r3.txt). Las notas de los coros y de la orquesta vienen de [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), de Benjamin Gleitzman, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). En esta app están recortadas, tratadas e igualadas de volumen.
- **Frases («¡Vamos!», «Let's go!»…):** voz sintética, hecha con inteligencia artificial con [Kokoro](https://github.com/hexgrad/kokoro) (Apache 2.0).
- **Muelle, lluvia, mar y risas (CC BY 4.0):** "Oculus Audio Pack 01" by Oculus VR, LLC (https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/), licensed under CC BY 4.0. En esta app se han recortado, mezclado e igualado de volumen.
- **Los demás samples:** cada uno guarda su autor, su licencia y su enlace. La lista completa está en *Ajustes → Créditos y licencias*.
- **Dibujos:** [Fluent Emoji High Contrast](https://github.com/microsoft/fluentui-emoji), © Microsoft, [licencia MIT](iconos/LICENSE-fluentui-emoji.txt).
- **MP3:** [lamejs](https://github.com/shijinyu/lamejs), basado en LAME, [licencia LGPL](vendor/LICENSE-lamejs.txt).
- **Letra:** [Sofia Sans](https://github.com/lettersoup/Sofia-Sans), [licencia OFL 1.1](fuentes/OFL.txt).
