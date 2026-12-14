// Motor "foto a video".
// Hoy trabaja en MODO DE PRUEBA: no llama a ningún servicio ni cuesta dinero.
// Para conectar un proveedor real se cambian crear() y consultar(), y la web
// sigue usando las mismas direcciones (/api/videos).
const { randomUUID } = require("crypto");

const DURACION_SIMULADA_MS = 6000;
const CADUCIDAD_MS = 30 * 60 * 1000;
const MAXIMO_TRABAJOS = 200;

const formatos = ["vertical", "horizontal", "cuadrado"];
const trabajos = new Map();

function limpiar() {
    const ahora = Date.now();
    for (const [id, trabajo] of trabajos) {
        if (ahora - trabajo.creado > CADUCIDAD_MS || trabajos.size > MAXIMO_TRABAJOS) {
            trabajos.delete(id);
        }
    }
}

function crear({ idea, formato }) {
    const texto = typeof idea === "string" ? idea.trim() : "";
    if (!texto || texto.length > 500) {
        const error = new Error("Describe el movimiento en 500 caracteres o menos.");
        error.status = 400;
        throw error;
    }

    const id = randomUUID();
    trabajos.set(id, {
        creado: Date.now(),
        formato: formatos.includes(formato) ? formato : formatos[0]
    });
    limpiar();
    return consultar(id);
}

function consultar(id) {
    const trabajo = trabajos.get(id);
    if (!trabajo) return null;

    const progreso = Math.min(100, Math.round((Date.now() - trabajo.creado) / DURACION_SIMULADA_MS * 100));
    return {
        id,
        modo: "prueba",
        estado: progreso < 100 ? "procesando" : "listo",
        progreso,
        formato: trabajo.formato
    };
}

module.exports = { crear, consultar };
