# OpenEdit FX — Manual de uso

**Versión 1.0 · gratuito y de código abierto (MIT)**

Auto Edit, sincronización multicámara, silencios, cortes, subtítulos animados, títulos, efectos de sonido, presets y mezcla — dentro de Adobe Premiere Pro.

Premiere Pro 2022 o más reciente · Windows y macOS · Português, English, Español

> **En una frase:** abra el panel, importe el SRT de la transcripción de Premiere, elija la plantilla de subtítulos y haga clic en **Ejecutar Auto Edit**. Cada herramienta también funciona sola en su pestaña.

## Índice

0. Instalación
1. Conociendo el panel
2. Auto Edit
3. Auto Edit — ajustes de las etapas
4. Sincronizar cámaras y audio
5. Eliminar silencios
6. Cortes (Auto Cut)
7. Sound FX — biblioteca y SFX automático
8. Transcripción
9. Subtítulos — 4 pasos
10. Subtítulos — estilo, ubicación y Re-transcribir
11. Títulos animados
12. Audio — Auto Ducking y Normalizar
13. Presets y transiciones
14. Animación de texto
15. Motion Presets
16. Configuración
17. Deshacer, seguridad y dudas comunes
18. Glosario
19. Consejos: plantillas de After Effects, nombre y cargo, créditos

---

## 0. Instalación

OpenEdit FX **no tiene serial, período de prueba ni activación**. Todo viene liberado.

1. Cierre Premiere Pro.
2. Haga doble clic en **`INSTALAR - Windows.bat`** (Windows) o **`INSTALAR - macOS.command`** (macOS — la primera vez: clic derecho › Abrir).
3. Abra Premiere: **Ventana › Extensiones › OpenEdit FX**.

El instalador espera a que Premiere se cierre, copia el plugin a la carpeta de su usuario y habilita extensiones sin firmar. Si algo falla, abra **COMO INSTALAR.html** (pestaña Español) › Problemas comunes.

Para desinstalar: **`DESINSTALAR - Windows.bat`** o **`DESINSTALAR - macOS.command`**.

---

## 1. Conociendo el panel

| Parte | Para qué sirve |
|---|---|
| Cabecera | Nombre y versión, búsqueda de herramientas (escriba “whoosh”, “subtítulo”, “zoom”…), botón de idioma PT / EN / ES, enlace a la página del proyecto y Configuración (engranaje). |
| Pestañas | Todas, Favoritos, Auto Edit, Silencios, Tomas repetidas, Cortes, B-roll, Sound FX, Subtítulos, Transcripción, Audio, Sincronizar, Motion Presets, Animación de texto, Presets y transiciones, Configuración. |
| Pie | Accesos a Transcribir, Importar SRT y Subtítulos; a la derecha, la secuencia activa y las pistas que usará el plugin. |
| Barra Deshacer | Aparece arriba de cada área tras una acción, con la hora y el botón Deshacer. Guarda las 5 últimas por área. |
| Icono ? | Junto a cada opción: explica qué hace. |

![Inicio: cada tarjeta es una herramienta. La ★ la guarda en Favoritos. Arriba, las pestañas; abajo, la secuencia abierta.](img/es/01-inicio.png)

El panel cambia entre portugués, inglés y español con el botón superior; en Configuración hay temas Oscuro, Grafito y Claro. El diseño se adapta al ancho del panel.

---

## 2. Auto Edit

Hace toda la edición de una vez: sincroniza, corta, subtitula, añade títulos y zoom y mezcla el audio. Usted elige las etapas.

![Auto Edit: active o desactive cada etapa y ejecute todo de una vez.](img/es/06-auto-edit.png)

1. **Arme la secuencia** con el video y la voz (y, si tiene, cámaras extra, grabador y música).
2. **Importe el SRT** de la transcripción de Premiere — necesario para muletillas, subtítulos y títulos.
3. **Active las etapas** que quiera; las que tienen ajustes abren un cuadro debajo.
4. **Elija la plantilla** de subtítulos en *3. Estilo* y el idioma del texto.
5. **Haga clic en Ejecutar Auto Edit** y confirme. Al final aparece un resumen.

| Etapa | Qué hace |
|---|---|
| 1. Sincronizar cámaras y audio | Corre antes que todo, como fase separada — igual que la pestaña Sincronizar. |
| 2. Eliminar silencios | Quita las pausas largas en todas las pistas desbloqueadas, manteniendo la sincronía. |
| 3. Cortar muletillas | “eh”, “este”, “o sea”, “bueno” y palabras repetidas. Va en el mismo corte que los silencios. |
| 4. Cortar tomas repetidas | Cuando la persona reinicia la frase, queda solo la última toma. Solo corta repeticiones casi idénticas con tiempo exacto; las demás se revisan en la pestaña Tomas repetidas. |
| 5. Detectar cortes | Divide los clips en las pausas del habla. |
| 6. Corte multicámara automático | Cambia de cámara según quién habla (desactivado por defecto). |
| 7. Auto Zoom | Zoom en algunas tomas: rápido, medio o suave. |
| 8. Crear subtítulos | Subtítulos MOGRT con la plantilla y el estilo de la pestaña Subtítulos. |
| 9. Títulos animados | Frases de impacto en MAYÚSCULAS con la plantilla de título. |
| 10. Auto Ducking | Baja la música cuando hay voz. |
| 11. Normalizar audio | Deja la voz en un nivel constante (desactivado por defecto). |

> **Consejo:** antes de tocar la línea de tiempo el plugin pide confirmación y copia la secuencia en el bin **OpenEdit FX Backups**. Deshacer revierte todo de una vez.

---

## 3. Auto Edit — ajustes de las etapas

**Muletillas.** La transcripción encuentra la palabra y el audio encuentra dónde empieza y termina: el corte va de pausa a pausa. Solo sale lo que tiene una pausa clara a ambos lados.

| Opción | Qué hace |
|---|---|
| Palabras y expresiones | Lista por idioma. Clic para activar/desactivar, × para quitar, + para añadir, ↺ para restaurar. |
| Vacilaciones | ah, eh, hum, hmm, mm… |
| Palabras repetidas | “yo yo”, “que que” — sale la primera. |

**Corte multicámara automático.** Requiere las cámaras sincronizadas, una por pista de video, y un micrófono por persona en su propia pista de audio.

| Opción | Qué hace |
|---|---|
| Persona 1, 2… (hasta 4) | Micrófono y cámara de cada persona. Ya viene rellenado con las pistas. |
| Cámara general | Plano abierto cuando hablan dos a la vez. Opcional. |
| Ritmo de los cortes | Calmo (plano mínimo 3 s), Normal (2 s) o Rápido (1,2 s). |
| Variar con la cámara general | En intervenciones largas, muestra la general unos segundos. |

Los planos fuera del aire quedan **desactivados**, nunca borrados.

**Auto Zoom:** velocidad Rápida (~0,2 s), Media (~0,7 s) o Suave; cantidad Pocos, Medio o Muchos; escala relativa al clip, funciona en horizontal, vertical, 1:1 y 4K.

---

## 4. Sincronizar cámaras y audio

Alinea varias cámaras y audios externos (grabador, solapa, celular) por la forma de onda, con precisión inferior a 1 ms.

1. **Ponga todo en la línea de tiempo**, idealmente cada cámara en su pista.
2. **Haga clic en Analizar** (o active *Usar solo los clips seleccionados*).
3. **Revise la lista** — desplazamiento y confianza (alta, media, baja) de cada fuente. Haga clic en el círculo de otra fuente para cambiar la referencia.
4. **Haga clic en Sincronizar** — los clips se mueven sin tocar la referencia.

Después, para editar en multicámara: seleccione los clips › Clip › Anidar › clic derecho en la secuencia anidada › Multicámara › Activar.

> **Atención:** una cámara que está solo como video necesita ffmpeg para leer el audio del archivo.

---

## 5. Eliminar silencios

1. **Elija el tramo** (secuencia entera o entre In y Out) y la pista analizada.
2. **Haga clic en Analizar** — la forma de onda muestra los silencios en rojo.
3. **Haga clic en Eliminar** y confirme.

![Eliminar silencios: elija la pista de voz, analice y revise antes de aplicar.](img/es/08-silencios.png)

| Opción | Qué hace |
|---|---|
| Pista analizada | Automático (voz) elige la pista del habla. |
| No cortar la música | La pista de música queda entera. Las pistas bloqueadas también. |
| Copia de seguridad automática | Duplica la secuencia antes de cualquier cambio. |
| Sensibilidad | 1 a 10. Más alta encuentra pausas más suaves. |
| Silencio mínimo | Las pausas menores se quedan. |
| Umbral de volumen | Automático o manual en dB. |
| Márgenes de seguridad | Milisegundos preservados antes y después del habla. |

### Tomas repetidas (la persona se equivocó y repitió la frase)

Al grabarse hablando es común equivocarse, parar y empezar la frase de nuevo. Cada intento es una **toma** (*take*). Esta herramienta encuentra esas repeticiones y deja **solo la última toma**.

![Tomas repetidas: la lista muestra lo que sale (tachado) y lo que queda, con el tiempo de cada tramo.](img/es/11-tomadas.png)

**Ejemplo.** “Hoy les voy a mostrar cómo… eh… Hoy les voy a mostrar cómo editar más rápido.” El plugin corta “Hoy les voy a mostrar cómo… eh…” y queda “Hoy les voy a mostrar cómo editar más rápido.” También funciona con varios intentos seguidos: salen todos menos el último.

**Antes de empezar:** importe el SRT de la transcripción (sección 8).

1. Abra la pestaña **Tomas repetidas** (dos flechas en círculo) o busque “toma”.
2. Elija el **Rigor**: **Riguroso** (solo casi idénticas), **Normal** (recomendado) o **Suelto** (encuentra intentos con más palabras distintas; revise con atención).
3. Haga clic en **Buscar tomas repetidas**.
4. **Revise la lista**: **Sale** (tachado), **Queda**, tiempo y segundos quitados. **Tiempo exacto** (verde): el corte cae al inicio de un bloque; **Tiempo aproximado** (amarillo): el tiempo de la palabra es estimado, por eso viene **desmarcado**.
5. Haga clic en **▶** para llevar el cabezal 1 s antes del tramo y pulse **espacio** en Premiere para escuchar.
6. Desmarque lo que no quiera y haga clic en **Cortar N marcadas**. Todas las pistas quedan sincronizadas y la transcripción se ajusta.

> **¿Estilo y no error?** Las frases parecidas a propósito (“Creo que esto es bueno. Creo que aquello es malo.”) no se cortan: solo cuenta como repetición cuando el primer intento aparece casi entero, en orden, al inicio del segundo.

> **En Auto Edit:** active **Cortar tomas repetidas**. Ahí solo salen las repeticiones casi idénticas con tiempo exacto. **¿Se equivocó?** Use Deshacer del panel o Ctrl+Z.

---

## 6. Cortes (Auto Cut)

Encuentra puntos de corte naturales y divide los clips, sin borrar nada.

1. **Elija dónde cortar** — Pausas del habla, Fin de cada frase (SRT) o Cambio de escena (video).
2. **Ajuste la precisión** y haga clic en Analizar cortes.
3. **Desmarque** los que no quiera y haga clic en Aplicar.

> **Atención:** Cambio de escena necesita ffmpeg. Fin de frase usa el SRT importado.

### B-roll de carpeta (imágenes de apoyo automáticas)

El **B-roll** son las imágenes de apoyo que aparecen sobre quien habla para ilustrar el tema. Ejemplo: la persona dice “fuimos a la playa” y durante 3 segundos aparece un video de playa. Los programas de pago lo hacen con bancos de imágenes en internet. OpenEdit FX usa **sus propias carpetas** de videos y fotos, sin internet y sin suscripción.

![B-roll de carpeta: la carpeta con sus archivos y las opciones.](img/es/12-broll.png)

**Cómo se elige el clip.** El plugin lee el **nombre de los archivos** y de las **carpetas**. Cuando una palabra dicha aparece en el nombre, ese archivo entra en ese momento.

| Se dice | Archivo en la carpeta | ¿Entra? |
|---|---|---|
| “fuimos a la **playa**” | playa-atardecer.mp4 | Sí |
| “las **playas** del norte” | playa-atardecer.mp4 | Sí (el plural no importa) |
| “volví a la **oficina**” | oficina computadora.mov | Sí |
| “el **viaje** fue genial” | Viaje/avion-despegando.mp4 | Sí (cuenta el nombre de la carpeta) |
| “el **coche** se averió” | (ningún archivo con “coche”) | No: ahí no entra nada |

> **Consejo para nombrar:** use palabras que describan la escena, separadas por guion, espacio o guion bajo: “perro-corriendo-parque.mp4”, “cafe taza mesa.jpg”. Palabras como “4K”, “HD”, “final” y los números se ignoran.

**Antes de empezar:** importe el SRT de la transcripción (sección 8).

1. Abra la pestaña **B-roll** (icono de foto) o busque “b-roll”.
2. En **Carpetas de B-roll**, haga clic en **Añadir carpeta** y elija la carpeta (puede ser un disco externo) con sus videos y fotos. También se leen las subcarpetas. Abajo aparece cuántos videos e imágenes se encontraron. Si agrega archivos nuevos, haga clic en **Reescanear**.
3. Ajuste las **Opciones**: **Duración de cada B-roll** (3 s por defecto), **Intervalo mínimo entre B-rolls** (8 s por defecto, para no tapar a la persona todo el tiempo), **Máximo de B-rolls**, **Sin sonido del B-roll** (activado: solo se oye la voz) y **Llenar la pantalla** (activado: el clip se amplía para cubrir el cuadro, sin barras negras).
4. Haga clic en **Buscar dónde va B-roll**.
5. **Revise la lista**: miniatura, tiempo en la línea de tiempo, la palabra encontrada (resaltada en la frase) y el archivo elegido. Pase el mouse sobre la miniatura de un video para verlo.

![La lista: tiempo, palabra encontrada, frase y el clip que va a entrar.](img/es/13-broll-lista.png)

6. Si varios archivos coinciden con una palabra, una lista permite **cambiar el clip**. Haga clic en **▶** para llevar el cabezal al tramo.
7. Desmarque lo que no quiera y haga clic en **Insertar N B-rolls**.

**En la línea de tiempo.** Cada clip entra en una **pista de video libre sobre el video principal** (V2, V3…) en el momento de la palabra. El plugin elige una pista cuya pista de audio del mismo número también esté libre, para **no borrar nunca su música ni su voz**; si no hay, crea pistas. Los archivos van a la carpeta **OpenEdit FX B-roll** del panel Proyecto. No se corta ni se borra nada de su video.

> **¿No le gustó?** Use Deshacer del panel (quita todos los B-rolls de una vez) o borre el clip. **¿Sin resultados?** Ningún nombre de archivo contiene una palabra dicha; cambie el nombre de algunos archivos con palabras del tema del video.

---

## 7. Sound FX — biblioteca y SFX automático

**Biblioteca.** Lee el pack del plugin (`packs/Sound Effects`) y las carpetas que usted añada. Categorías automáticas (Whoosh, Hit, Impact, Rise, Transition, Bass drop, Click, Glitch, Pop, Swoosh, UI, Cinematic) por el nombre del archivo y de la carpeta. ▶ reproduce, ★ marca favorito, + coloca en el cabezal. *Limpiar SFX* quita solo los sonidos que colocó el plugin.

**SFX automático.**

| Disparador | Sonido elegido |
|---|---|
| Cortes y transiciones | whoosh/swoosh empezando un poco antes del corte. |
| Entrada de textos y títulos | click/pop — o hit/glitch/whoosh según el nombre de la plantilla. |
| Palabras fuertes | hit/impact en números y palabras de énfasis. |

Haga clic en **Preview** para ver la lista tiempo → sonido y luego en **Generar SFX**. Los sonidos van a la pista **SFX**.

---

## 8. Transcripción

El plugin usa la transcripción del propio Premiere — gratuita, en su computadora, sin clave de API.

![Transcripción: los pasos de Premiere aparecen en el panel. Las palabras destacadas son las “fuertes”, usadas en títulos y SFX.](img/es/07-transcricao.png)

1. **Abra el panel Texto** — Ventana › Texto, pestaña Transcripción.
2. **Haga clic en Transcribir secuencia.**
3. **Cree los subtítulos y exporte el SRT** — pestaña Subtítulos, menú ••• › Exportar a archivo SRT.
4. **Importe el SRT aquí** — pestaña Transcripción o botón Importar SRT del pie.

> **Consejo:** importe el SRT de la secuencia original, antes de eliminar silencios. El plugin reajusta los tiempos solo.

---

## 9. Subtítulos — 4 pasos

**1. Archivo** — arrastre o elija un `.srt`, `.vtt` o `.csv`.

![Pestaña Subtítulos: cada paso es una sección que se abre y se cierra.](img/es/02-legendas-arquivo.png)

**2. Texto**

| Opción | Qué hace |
|---|---|
| Mantener / Reorganizar | Usa los bloques del archivo o rehace la división. |
| Caracteres por subtítulo | Límite por línea (también respeta el ancho real de la plantilla). |
| Líneas por subtítulo | 1 a 6, cada una en un campo de texto de la plantilla. |
| Palabra por palabra | Una palabra por subtítulo (estilo TikTok/Reels). |
| Quitar puntuación, MAYÚSCULAS | Ajustes de texto. |

Ninguna línea se sale de la pantalla: el límite se calcula con el ancho de la composición del MOGRT y el ancho real de las letras.

---

## 10. Subtítulos — estilo, ubicación y Re-transcribir

**3. Estilo:** Biblioteca de MOGRT (filtros por carpeta y proporción 16:9 / 9:16 / 1:1) con los controles de la plantilla; selector de fuente; *Desde la línea de tiempo* (tomar el estilo de un MOGRT ya estilizado); *Subtítulo nativo* de Premiere.

![Paso 3. Estilo: la biblioteca de plantillas. La etiqueta AE marca las hechas en After Effects; los filtros separan las que funcionan sin él.](img/es/03-legendas-estilo.png)

**4. Ubicación:** pista nueva o existente, preguntar antes de sobrescribir, encajar en el cuadro.

Haga clic en **Añadir N subtítulos**. *Actualizar estilo en la pista* reaplica el estilo manteniendo el texto.

**Re-transcribir** cambia los subtítulos de la línea de tiempo por la plantilla elegida ahora — mismos tiempos, misma pista.

### Ejemplo completo: sus primeros subtítulos

Una prueba de principio a fin con **una sola plantilla**, para entender el camino. Necesita dos cosas: el **texto** (archivo SRT, hecho por Premiere) y el **aspecto** (archivo MOGRT, la plantilla de animación).

**Preparación (una vez).** Cree una carpeta, por ejemplo `D:\Subtitulos prueba`, y ponga en ella **un solo** archivo `.mogrt`. Video vertical (celular): plantilla **9x16**; horizontal: **16x9**.

**Parte 1 — generar el texto en Premiere**

1. Abra la secuencia del video.
2. **Ventana › Texto**, pestaña **Transcripción** › **Transcribir secuencia** › idioma › OK.
3. Haga clic en **Crear subtítulos** › OK.
4. En la pestaña **Subtítulos** del panel Texto, haga clic en **•••** › **Exportar a archivo SRT** y guárdelo, por ejemplo, como `mi-video.srt`.

**Parte 2 — aplicar el aspecto en OpenEdit FX (pestaña Subtítulos)**

1. **1. Archivo de subtítulos:** arrastre `mi-video.srt`. Aparece la lista de frases.
2. **3. Estilo:** haga clic en el botón **+** (Añadir carpeta), junto a la búsqueda, y elija `D:\Subtitulos prueba`. Solo aparece su plantilla: haga clic en ella.
3. **4. Dónde colocar:** deje **Pista nueva**.
4. Haga clic en **Añadir N subtítulos**. Entran en la línea de tiempo ya animados.

> **¿No le gusta?** Use Deshacer del panel. Para probar otro aspecto, ponga otro `.mogrt` en la carpeta, elíjalo en el paso 3 y haga clic en **Re-transcribir**: el texto y los tiempos se mantienen.

> **¿"Este archivo SRT está vacío o mal formado"?** Soltó un `.mogrt` (el aspecto) en el campo 1. El campo 1 solo acepta texto: `.srt`, `.vtt` o `.csv`.

### ¿Qué plantilla funciona? (etiqueta AE)

Algunas plantillas `.mogrt` se hacen en **Premiere** y otras en **After Effects**. El plugin lo detecta y lo muestra en la biblioteca:

| Lo que ve | Qué significa |
|---|---|
| **Sin etiqueta** | Hecha en Premiere. Siempre funciona. |
| Etiqueta **AE** morada | Hecha en After Effects y After Effects está instalado: funciona. |
| Etiqueta **AE** roja | Hecha en After Effects, pero **no** está instalado: Premiere mostrará un error. |
| Filtros **Todas / Funciona sin After Effects / Necesita After Effects** | Aparecen encima de la búsqueda cuando hay plantillas de After Effects. |

> **Seguridad:** con una plantilla de etiqueta roja el plugin no empieza; avisa antes, en lugar de dejar que Premiere abra un error por subtítulo.

### Fuente que falta: instalar con un clic

Cada plantilla usa una o más **fuentes**. Si una fuente no está instalada, Premiere la cambia por otra y el aspecto cambia. OpenEdit FX avisa y lo resuelve:

![Aviso de fuentes que faltan en la biblioteca, con el botón Instalar.](img/es/10-fontes.png)

- **En la biblioteca:** un aviso amarillo muestra cuántas fuentes faltan, con **Instalar las N fuentes que faltan**.
- **En la plantilla elegida:** el aviso “Fuente de la plantilla no instalada” tiene el botón **Instalar fuentes**.
- **En las tarjetas:** el icono **(i)** amarillo marca las plantillas con fuentes que faltan.

**Qué pasa al hacer clic:**

1. El plugin muestra qué fuentes buscará y pide confirmación.
2. Busca primero **dentro del pack** (muchos traen los archivos `.ttf`/`.otf` en una carpeta “Fonts”).
3. Después busca en **sus carpetas de fuentes** (vea abajo), si guardó alguna.
4. Lo que aún falte lo busca en **Google Fonts**, la biblioteca gratuita de Google (necesita internet).
5. Instala **solo para su usuario**, sin contraseña de administrador.
6. Muestra el resultado: las fuentes instaladas, las no encontradas (con enlace para buscarlas) y los enlaces de fuentes que vinieron con el pack.

> **Importante:** después de instalar, **cierre y abra Premiere**. Solo ve las fuentes nuevas al reiniciar.

> **¿Tiene un disco solo de fuentes?** En la ventana de resultado, haga clic en **Buscar en una carpeta del PC…** y elija la carpeta (p. ej. el disco externo). El plugin busca en todas las subcarpetas e instala lo que encuentre. La primera búsqueda lee todos los archivos y puede tardar unos minutos en un disco grande; después el índice queda guardado y las siguientes son rápidas. La carpeta queda guardada y se usa automáticamente (con el disco conectado). Haga clic en **×** para quitarla. Las fuentes dentro de archivos `.zip` no se leen: descomprímalos antes.

> **¿No la encontró?** Muchas fuentes de plantillas son de pago o de uso personal. Descárguela del sitio de la fuente, haga doble clic en el archivo `.ttf` u `.otf` y pulse **Instalar**, o elija otra fuente en el campo **Fuente** de la plantilla.

---

## 11. Títulos animados

Encuentra las frases de mayor impacto y crea títulos en MAYÚSCULAS. Cantidad: Pocos (≈ 1 cada 30 s), Medio (15 s) o Muchos (8 s). *Preview* lista los títulos antes de crearlos.

![Títulos animados está al final de la pestaña Subtítulos.](img/es/05-titulos-animados.png)

---

## 12. Audio — Auto Ducking y Normalizar

Solo keyframes y ganancia de clips; sus archivos no se modifican.

- **Auto Ducking:** pistas de voz y música (automáticas o a mano), cuánto bajar (-6 a -18 dB; -12 dB sirve para casi todo), ataque y retorno.
- **Normalizar:** nivel objetivo de la voz (-18 dB es un buen estándar); el pico queda siempre por debajo de -1 dB.

---

## 13. Presets y transiciones

Biblioteca de packs de efectos con vista previa en video y sonido. Pegue el pack entero en `packs/Presets/` y aparece solo. Doble clic aplica en el cabezal, en pistas libres y ajustado al tamaño de la secuencia; clic derecho ofrece más opciones.

> **Atención:** usa copiar/pegar de Premiere. No toque teclado ni mouse durante ~2 s. En macOS, permita Premiere en Ajustes del Sistema › Privacidad y seguridad › Accesibilidad.

**Movimientos rápidos** (zoom, punch, shake, pan, rotación, speed ramp, motion blur…) con intensidad 1 a 10, y **Clonar estilo** entre clips.

---

## 14. Animación de texto

Cambia títulos y textos de la línea de tiempo por versiones animadas (Decode, Fade, Position, Scale, Skew, Tracking…). Seleccione los textos, pase el mouse sobre las tarjetas y haga doble clic. Opciones: mantener estilo del texto, reemplazar el original, insertar en el cabezal. Plantillas en `packs/Text Animation/`.

---

## 15. Motion Presets

Animaciones de entrada y salida en los clips seleccionados (2D/3D Rotation, Blur, Flicker, Glitch, Position, Scale, Shake…). Elija Entrada, Salida o Entrada + Salida y haga doble clic en el preset. Se leen de `packs/Motion Presets/` (sufijos `_IN` / `_OUT`).

---

## 16. Configuración

Idioma y tema · copia de seguridad automática · preview antes de aplicar · confirmar cambios · usar la carpeta packs · carpetas extra de SFX/MOGRT · nombre de la pista de SFX · ruta de ffmpeg · **Proyecto de código abierto** (página del proyecto y reportar un problema) · **Soporte** (genera un informe de errores .txt) · restaurar configuración.

![Configuración: idioma, tema, carpetas de plantillas y sonidos, enlaces del proyecto.](img/es/09-configuracoes.png)

Los datos del plugin están en `%APPDATA%\OpenEditFX` (Windows) o `~/Library/Application Support/OpenEditFX` (macOS).

---

## 17. Deshacer, seguridad y dudas comunes

Nada es definitivo y ningún medio original se modifica. Cada acción muestra la barra Deshacer (5 últimas por área). Las acciones que solo añaden clips se deshacen quitando esos clips; las que cortan restauran la copia anterior, y la versión editada queda en el bin **OpenEdit FX Backups**. También todo queda en el historial de Premiere (Ctrl+Z / Cmd+Z).

| Situación | Qué hacer |
|---|---|
| No se crean subtítulos en Auto Edit | Elija una plantilla en Subtítulos › 3. Estilo. |
| Plantilla 9:16 en secuencia 16:9 | Elija una plantilla con la misma proporción. |
| Fuente de la plantilla no instalada | Haga clic en **Instalar fuentes** en el aviso (paso 3) y reinicie Premiere. Si no la encuentra, instálela a mano o elija otra fuente. |
| El preset cayó en el lugar equivocado | El plugin deshace y reintenta. Si se interrumpe, use Desbloquear pistas. |
| Cambio de escena no funciona | Instale ffmpeg o indique la ruta en Configuración. |
| El panel no aparece / queda en blanco | Vea **COMO INSTALAR.html** › Problemas comunes. |

## 18. Glosario

| En el panel | Qué significa |
|---|---|
| MOGRT (.mogrt) | Plantilla de animación lista (Motion Graphics Template): color, fuente y cómo entra y sale el texto. |
| SRT (.srt) | Archivo de texto con lo que se dijo y cuándo. Es el **contenido** del subtítulo; el MOGRT es el **aspecto**. |
| Subtítulos | Todo lo hablado como texto, de principio a fin. |
| Títulos animados | Frases **destacadas** grandes y en MAYÚSCULAS. El plugin elige solo las más fuertes (números, palabras como “nunca”, “gratis”) y muestra pocas. No son los subtítulos completos. |
| Destacar palabras | Colorea las palabras importantes dentro del subtítulo. |
| Re-transcribir | Cambiar el aspecto de los subtítulos que ya están en la línea de tiempo, manteniendo texto y tiempos. |
| Pista (V1, A1…) | Cada fila de la línea de tiempo. V = video, A = audio. |
| Bin | Carpeta dentro del proyecto de Premiere. |
| SFX | Efectos de sonido (whoosh, hit, glitch…). |
| Ducking | Bajar la música automáticamente cuando alguien habla. |
| Normalizar | Dejar todos los clips con el mismo volumen. |
| Preset | Efecto listo para aplicar con un clic. |
| Pack | Paquete de contenido (plantillas, sonidos o presets) que usted añade al plugin. |
| Lower third (tercio inferior) | Franja en la parte de abajo con el nombre y el cargo de quien habla. |
| Créditos | Texto al final del video con quienes participaron; normalmente sube por la pantalla. |
| 9x16 / 16x9 / 1x1 | Video vertical (celular), horizontal (TV/YouTube) y cuadrado. |

## 19. Consejos: plantillas de After Effects, nombre y cargo, créditos

### ¿OpenEdit FX funciona en After Effects?

**No.** OpenEdit FX funciona solo dentro de **Premiere Pro**. Sí usa plantillas `.mogrt` hechas en After Effects, con una condición:

| Tipo de plantilla | ¿Funciona en Premiere? |
|---|---|
| Hecha en **Premiere** | Sí, sin nada extra. |
| Hecha en **After Effects** | Solo con **After Effects instalado** en el mismo equipo (no hace falta abrirlo). |

Sin After Effects, Premiere muestra **“Error al importar la plantilla de animación… instale After Effects”**. Instale After Effects o use plantillas hechas en Premiere (busque **“Premiere Pro”** y **“No plugins required”**).

> **Versión correcta:** After Effects debe ser del **mismo año** que Premiere (Premiere 2026 → After Effects 2026, Premiere 2027 → After Effects 2027).

> **¿El aviso no se cierra?** Suelen ser varios avisos seguidos: Premiere coloca un subtítulo a la vez y cada intento lo abre de nuevo. Pulse **Enter** varias veces. Si no termina, cierre Premiere desde el **Administrador de tareas** (Ctrl+Shift+Esc). Lo no guardado se pierde, pero Premiere guarda copias en la carpeta **Adobe Premiere Pro Auto-Save**, en Documentos.

### Nombre y cargo de quien habla (lower third)

La franja con el nombre y el cargo de quien habla, en la parte de abajo, se llama **lower third**. OpenEdit FX tiene una herramienta para eso: **pestaña Subtítulos › Nombre y cargo (lower third)**, al final.

![Nombre y cargo: galería de plantillas con vista previa, botón Importar .mogrt, campos, personas guardadas y posición.](img/es/04-nome-e-cargo.png)

**1. Elija (o importe) la plantilla**

- La **galería** muestra las plantillas con miniatura. Haga clic en una para elegirla; pase el ratón para ver la animación cuando la plantilla trae video de vista previa.
- **Parecen franjas de nombre** muestra solo las plantillas cuya carpeta o nombre tiene “lower”, “third”, “nombre”… **Todas** muestra la biblioteca entera. La **búsqueda** filtra por nombre.
- ¿No tiene ninguna? Descargue un pack de lower thirds (archivos `.mogrt`) y haga clic en **Importar .mogrt**. Se copian a la carpeta de plantillas de OpenEdit FX y la primera queda elegida. El botón de **carpeta** añade una carpeta entera.
- Un **cuadro de vista previa** muestra el nombre, si es de Premiere o de After Effects y cuántos campos de texto tiene.

> **Atención:** las plantillas de **subtítulos** (p. ej. “Subtitle Maker”, campo “Paste SRT Here”) no son franjas de nombre. Funcionan, pero parecen subtítulos.

**2. Revise los campos**

- **Campo del nombre** / **Campo del cargo**: el plugin elige los dos primeros campos.
- Plantilla con **un solo campo**: el cargo queda en **“En un segundo clip, debajo del nombre”**. El nombre va en la plantilla y el cargo en un **segundo clip igual, justo debajo**: siempre en líneas separadas.

**3. Escriba y posicione**

1. Escriba el **Nombre** y el **Cargo o descripción**.
2. **Tiempo en pantalla:** de 4 a 6 segundos es lo habitual.
3. **Posición:**

| Opción | Qué hace |
|---|---|
| **Automática** (recomendada) | Si ya hay **subtítulos** en ese tramo, la franja **sube** para no taparlos. |
| **La de la plantilla** | No cambia la posición. |
| **Un poco más arriba** | Sube siempre. |
| **Arriba de la pantalla** | Lleva la franja a la parte de arriba. |

4. Lleve el **cabezal** al momento en que la persona **empieza a hablar**.
5. Haga clic en **Insertar en el cabezal**. La franja va a una pista de video libre **encima** del video (V2, V3…), nunca en la pista de los subtítulos.

**Personas guardadas:** **Guardar persona** la añade a la lista; un clic rellena los campos la próxima vez. **×** la quita.

> **¿Se equivocó?** Use Deshacer del panel o Ctrl+Z. Para ajustar después, seleccione el clip y use **Gráficos esenciales** (texto) o **Controles de efectos › Movimiento › Posición**.

**Sin el plugin:** **Ventana › Gráficos esenciales**, pestaña **Examinar**, busque “lower third”, arrástrela encima del video y escriba en la pestaña **Editar**.

### Créditos al final

1. Vaya al **final de la línea de tiempo**.
2. Use la herramienta **Texto** (**T**) y escriba los créditos, **uno por línea**.
3. En **Gráficos esenciales**, haga clic en un área vacía de la lista de capas y marque **Desplazar**.
4. **Estire el clip de texto** para que se desplace más despacio.

---

*OpenEdit FX es software libre bajo la licencia MIT. Contribuciones, traducciones e informes de errores son bienvenidos.*
