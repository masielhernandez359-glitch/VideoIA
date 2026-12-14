// Motor propio de VideoIA: graba en el navegador lo que se dibuja, con audio opcional.
// No usa servicios externos: las fotos y las voces no salen del equipo.
(function () {
    const MAXIMO_SEGUNDOS = 90;

    // Convierte un archivo o grabación en audio listo para usar.
    async function leerAudio(blob) {
        const contexto = new AudioContext();
        try {
            const audio = await contexto.decodeAudioData(await blob.arrayBuffer());
            if (audio.duration > MAXIMO_SEGUNDOS) {
                throw new Error("El audio no puede pasar de " + MAXIMO_SEGUNDOS + " segundos.");
            }
            return audio;
        } catch (error) {
            if (error.message.includes("segundos")) throw error;
            throw new Error("No se pudo leer el audio. Prueba con MP3 o WAV.");
        } finally {
            contexto.close();
        }
    }

    // dibujar(ms, volumen, total) pinta cada fotograma; volumen va de 0 a 1.
    async function grabar({ canvas, segundos, audio, dibujar, avance }) {
        if (!window.MediaRecorder || !canvas.captureStream) {
            throw new Error("Este navegador no permite grabar video. Prueba con Chrome.");
        }
        const total = (audio ? audio.duration : segundos) * 1000;
        const stream = canvas.captureStream(30);
        let contexto, fuente, analizador, muestras;

        if (audio) {
            contexto = new AudioContext();
            await contexto.resume();
            fuente = contexto.createBufferSource();
            fuente.buffer = audio;
            analizador = contexto.createAnalyser();
            analizador.fftSize = 1024;
            muestras = new Uint8Array(analizador.fftSize);
            const salida = contexto.createMediaStreamDestination();
            fuente.connect(analizador);
            fuente.connect(salida);
            salida.stream.getAudioTracks().forEach(pista => stream.addTrack(pista));
        }

        const tipo = ["video/mp4", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
        const grabadora = new MediaRecorder(stream, tipo ? { mimeType: tipo } : {});
        const partes = [];

        function volumen() {
            if (!analizador) return 0;
            analizador.getByteTimeDomainData(muestras);
            let suma = 0;
            for (const valor of muestras) suma += ((valor - 128) / 128) ** 2;
            return Math.min(1, Math.sqrt(suma / muestras.length) * 5);
        }

        return new Promise((resolve, reject) => {
            grabadora.ondataavailable = e => { if (e.data.size) partes.push(e.data); };
            grabadora.onerror = () => reject(new Error("No se pudo grabar el video."));
            grabadora.onstop = () => {
                stream.getTracks().forEach(pista => pista.stop());
                if (contexto) contexto.close();
                resolve(new Blob(partes, { type: grabadora.mimeType }));
            };

            dibujar(0, 0, total);
            grabadora.start();
            if (fuente) fuente.start();
            const inicio = performance.now();
            const reloj = setInterval(() => {
                const ms = Math.min(total, performance.now() - inicio);
                dibujar(ms, volumen(), total);
                if (avance) avance(ms / total);
                if (ms === total) {
                    clearInterval(reloj);
                    grabadora.stop();
                }
            }, 33);
        });
    }

    // Muestra el video terminado y prepara la descarga.
    let direccion = "";
    function mostrar(blob, video, enlace, nombre) {
        URL.revokeObjectURL(direccion);
        direccion = URL.createObjectURL(blob);
        video.src = direccion;
        video.hidden = false;
        enlace.href = direccion;
        enlace.download = nombre + (blob.type.includes("mp4") ? ".mp4" : ".webm");
        enlace.hidden = false;
    }

    // Graba la voz con el micrófono. El mismo botón empieza y detiene.
    function microfono(boton, estado, alTerminar) {
        let grabadora;
        boton.addEventListener("click", async () => {
            if (grabadora && grabadora.state === "recording") {
                grabadora.stop();
                return;
            }
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const partes = [];
                grabadora = new MediaRecorder(stream);
                grabadora.ondataavailable = e => partes.push(e.data);
                const limite = setTimeout(() => grabadora.stop(), MAXIMO_SEGUNDOS * 1000);
                grabadora.onstop = () => {
                    clearTimeout(limite);
                    stream.getTracks().forEach(pista => pista.stop());
                    boton.textContent = "🎤 Grabar mi voz";
                    estado.textContent = "✓ Voz grabada.";
                    alTerminar(new Blob(partes, { type: grabadora.mimeType }));
                };
                grabadora.start();
                boton.textContent = "⏹ Detener";
                estado.textContent = "Grabando... habla ahora.";
            } catch (error) {
                estado.textContent = "No se pudo usar el micrófono. Revisa el permiso del navegador.";
            }
        });
    }

    window.Motor = { leerAudio, grabar, mostrar, microfono };
})();
