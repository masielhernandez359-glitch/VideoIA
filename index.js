
const express = require("express");
const path = require("path");
const OpenAI = require("openai");
require("dotenv").config();
console.log("OPENAI_KEY_PRESENTE:", Boolean(process.env.OPENAI_API_KEY));

const app = express();
const PORT = process.env.PORT || 3000;

// ConfiguraciÃ³n
app.use(express.json());
app.use(express.static(__dirname, { index: false }));

// ConexiÃ³n con OpenAI
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// PÃGINA PRINCIPAL
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "estudio.html"));
});

// PÃGINA DEL ESTUDIO
app.get("/estudio", (req, res) => {
    res.sendFile(path.join(__dirname, "estudio.html"));
});

// GENERADOR DE GUIONES CON IA
app.post("/api/generar-guion", async (req, res) => {
    try {
        const {
            tema,
            categoria,
            plataforma,
            idioma,
            duracion
        } = req.body;

        if (!tema || !tema.trim()) {
            return res.status(400).json({
                error: "Escribe el tema de tu video."
            });
        }

        const respuesta = await openai.responses.create({
            model: "gpt-4.1-mini",
            instructions: "Eres un guionista profesional especializado en videos para TikTok, YouTube e Instagram. Escribes guiones originales, atractivos y fÃ¡ciles de entender. Responde en el idioma solicitado.",
            input: `Crea un guion profesional para un video.

Tema: ${tema}
CategorÃ­a: ${categoria || "General"}
Plataforma: ${plataforma || "TikTok"}
Idioma: ${idioma || "EspaÃ±ol"}
DuraciÃ³n: ${duracion || "1 minuto"}

Incluye:
1. TÃ­tulo atractivo.
2. Gancho inicial.
3. IntroducciÃ³n.
4. Desarrollo.
5. Cierre.
6. Llamada a la acciÃ³n.

Haz que el guion sea natural, interesante y adecuado para la plataforma indicada.`
        });

        res.json({
            guion: respuesta.output_text
        });

    } catch (error) {
        console.error("Error al generar guion:", error.message);

        res.status(500).json({
            error: "No se pudo generar el guion. Revisa tu clave API y la configuraciÃ³n de OpenAI."
        });
    }
});

// RUTA PARA COMPROBAR QUE EL SERVIDOR FUNCIONA
app.get("/api/estado", (req, res) => {
    res.json({
        mensaje: "VideoIA estÃ¡ funcionando correctamente."
    });
});

// INICIAR SERVIDOR
app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("VIDEOIA ESTÃ EN FUNCIONAMIENTO");
    console.log(`Abre: http://localhost:${PORT}`);
    console.log("--------------------------------");
});

console.log("OPENAI_KEY_PRESENTE:", Boolean(process.env.OPENAI_API_KEY));

