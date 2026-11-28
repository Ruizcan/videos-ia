"""Lo que existe en motor/catalogo.js, para validar guiones desde Python.
Si agregas algo al catálogo de JavaScript, agrégalo también aquí."""

LUGARES = {  # nombre → texto del cartel por defecto
    "zoologico": "ZOOLÓGICO",
    "calle": "CALLE 72",
    "playa": "PLAYA",
    "sala": "HOGAR",
}
OBJETOS = ["arepa", "empanada", "pizza", "helado", "celular", "cafe", "perro_caliente"]
AMENAZAS = {  # nombre → impactos posibles
    "hipopotamo": ["sienta", "cae"],
    "elefante": ["sienta", "cae"],
    "vaca": ["sienta", "cae"],
    "ballena": ["cae"],
    "piano": ["cae"],
    "yunque": ["cae"],
    "carro": ["atropella"],
    "bus": ["atropella"],
}
PLANOS_DATO_ABSURDO = ["intro", "amenaza", "impacto", "lugar", "remate", "cierre"]
ANCLAS = ["tu", "cosa", "amenaza"]
