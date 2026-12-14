require("dotenv").config();
const express = require("express");
const path = require("path");
const OpenAI = require("openai");
const fotoAVideo = require("./engines/foto-a-video");
const guionAVideo = require("./engines/guion-a-video");

const app = express();
const PORT = process.env.PORT || 3000;

// Render pone la app detrás de un proxy: así req.ip es la del visitante.
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));

const openai = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;

// Solo se publican estos archivos. El resto del proyecto queda privado.
const paginas = {
    "/": "estudio.html",
    "/estudio": "estudio.html",
    "/crear-video.html": "crear-video.html",
    "/foto-a-video": "foto-a-video.html",
    "/guion-a-video": "guion-a-video.html",
    "/mujer-videoia.webp": "mujer-videoia.webp",
    "/motor.js": "motor.js",
    "/estilos.css": "estilos.css",
    "/voces": "voces.html",
    "/crear-imagen": "crear-imagen.html"
};
for (const [ruta, archivo] of Object.entries(paginas)) {
    app.get(ruta, (_req, res) => res.sendFile(path.join(__dirname, archivo)));
}
app.get("/guiones", (_req, res) => res.redirect("/estudio#guiones"));

app.get("/api/estado", (_req, res) => {
    res.json({
        mensaje: "VideoIA está funcionando correctamente.",
        openaiConfigurado: Boolean(openai)
    });
});

// Límite de uso para proteger el saldo de OpenAI (se reinicia con el servidor).
const VENTANA_MS = 10 * 60 * 1000;
const MAXIMO_POR_VISITANTE = 5;
const MAXIMO_DIARIO = 50;
const visitas = new Map();
let dia = "";
let usosHoy = 0;

function limitar(req, res, next) {
    const ahora = Date.now();
    const hoy = new Date(ahora).toISOString().slice(0, 10);
    if (hoy !== dia) {
        dia = hoy;
        usosHoy = 0;
        visitas.clear();
    }

    const recientes = (visitas.get(req.ip) || []).filter(t => ahora - t < VENTANA_MS);
    if (recientes.length >= MAXIMO_POR_VISITANTE) {
        return res.status(429).json({ error: "Has generado varios guiones seguidos. Espera unos minutos." });
    }
    if (usosHoy >= MAXIMO_DIARIO) {
        return res.status(429).json({ error: "Se alcanzó el límite de guiones de hoy. Vuelve mañana." });
    }

    recientes.push(ahora);
    visitas.set(req.ip, recientes);
    usosHoy++;
    next();
}

const opciones = {
    categoria: ["General", "Educación", "Estilo de vida", "Negocios", "Entretenimiento", "Motivación"],
    plataforma: ["TikTok", "YouTube", "Instagram", "Facebook"],
    idioma: ["Español", "Inglés", "Portugués", "Francés"],
    duracion: ["30 segundos", "1 minuto", "3 minutos", "5 minutos"]
};

function validar(req, res, next) {
    const tema = typeof req.body?.tema === "string" ? req.body.tema.trim() : "";
    if (!tema) {
        return res.status(400).json({ error: "Escribe el tema de tu video." });
    }
    if (tema.length > 300) {
        return res.status(400).json({ error: "El tema no puede pasar de 300 caracteres." });
    }

    // Cualquier valor fuera de la lista se cambia por el primero.
    req.guion = { tema };
    for (const [campo, validos] of Object.entries(opciones)) {
        req.guion[campo] = validos.includes(req.body[campo]) ? req.body[campo] : validos[0];
    }
    next();
}

function disponible(_req, res, next) {
    if (!openai) {
        return res.status(503).json({ error: "El generador no está configurado todavía." });
    }
    next();
}

app.post("/api/generar-guion", validar, disponible, limitar, async (req, res) => {
    const { tema, categoria, plataforma, idioma, duracion } = req.guion;

    try {
        const respuesta = await openai.responses.create({
            model: "gpt-4.1-mini",
            max_output_tokens: 1500,
            instructions: "Eres un guionista profesional. Escribes guiones originales, naturales y atractivos para creadores de contenido. Responde en el idioma solicitado.",
            input: `Crea un guion profesional para un video.
Tema: ${tema}
Categoría: ${categoria}
Plataforma: ${plataforma}
Idioma: ${idioma}
Duración: ${duracion}

Incluye título, gancho inicial, introducción, desarrollo, cierre y llamada a la acción.`
        });

        if (!respuesta.output_text) {
            return res.status(502).json({ error: "La IA no devolvió texto. Inténtalo otra vez." });
        }
        res.json({ guion: respuesta.output_text });
    } catch (error) {
        console.error("Error al generar guion:", error.message);
        res.status(500).json({ error: "No se pudo generar el guion. Inténtalo más tarde." });
    }
});

// Motor de foto a video (modo de prueba).
app.post("/api/videos", (req, res) => {
    try {
        res.status(202).json(fotoAVideo.crear(req.body || {}));
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message });
    }
});
app.get("/api/videos/:id", (req, res) => {
    const trabajo = fotoAVideo.consultar(req.params.id);
    if (!trabajo) {
        return res.status(404).json({ error: "Ese video ya no está disponible." });
    }
    res.json(trabajo);
});

// Motor de guion a video (modo de prueba).
app.post("/api/guion-a-video", (req, res) => {
    try {
        res.json(guionAVideo.dividir(req.body?.guion));
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message });
    }
});

app.use((_req, res) => res.status(404).send("Página no encontrada."));

app.use((error, _req, res, _next) => {
    console.error("Error:", error.message);
    res.status(error.status || 500).json({ error: "No se pudo procesar la solicitud." });
});

app.listen(PORT, () => {
    console.log(`VideoIA en funcionamiento: http://localhost:${PORT}`);
});
