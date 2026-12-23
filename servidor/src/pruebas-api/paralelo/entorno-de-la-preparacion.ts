import { BD_PLANTILLA, urlDelPropietario } from './nombres-de-bases.js';

// La aplicación lee su configuración al importarse: `preparar-bases-paralelas.ts` importa esto antes que nada.
process.env.NODE_ENV = 'test';
process.env.URL_PUBLICA ??= 'http://localhost:5180';
process.env.DATABASE_URL = urlDelPropietario(BD_PLANTILLA);
