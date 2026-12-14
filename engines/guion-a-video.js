// Motor "guion a video": divide un guion en escenas.
// En MODO DE PRUEBA el navegador arma el video con las fotos del usuario;
// no se llama a ningún servicio ni cuesta dinero.
const MAXIMO_ESCENAS = 8;
const MAXIMO_POR_ESCENA = 160;

function dividir(guion) {
    const texto = typeof guion === "string" ? guion.replace(/[*#_`]/g, "").trim() : "";
    if (!texto || texto.length > 12000) {
        const error = new Error("Escribe un guion de 12.000 caracteres o menos.");
        error.status = 400;
        throw error;
    }

    const escenas = [];
    for (const linea of texto.split(/\n+/)) {
        const frases = linea.trim().match(/[^.!?]+[.!?]*/g) || [];
        let escena = "";
        for (const palabra of frases.join(" ").split(/\s+/).filter(Boolean)) {
            const unida = escena ? `${escena} ${palabra}` : palabra;
            if (escena && unida.length > MAXIMO_POR_ESCENA) {
                escenas.push(escena);
                escena = palabra;
            } else {
                escena = unida;
            }
        }
        if (escena) escenas.push(escena.slice(0, MAXIMO_POR_ESCENA));
    }

    return {
        modo: "prueba",
        escenas: escenas.slice(0, MAXIMO_ESCENAS),
        recortado: escenas.length > MAXIMO_ESCENAS
    };
}

module.exports = { dividir };
