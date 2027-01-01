/**
 * Las órdenes de la demo: `npm run demo:<orden> -w servidor`. Las barreras se revisan antes de importar la
 * aplicación (`docs/modulos/diseno-empresas-de-ejemplo.md`, punto 9).
 */
import { parseArgs } from 'node:util';
import { leerEntorno } from './entorno.js';
import { mensajeDeError } from './mensaje-de-error.js';
import { borrar, cargar, comprobar, reponer, type Orden } from './ordenes.js';
import { servir } from './servir.js';

const ORDENES: Record<string, (orden: Orden) => Promise<void>> = { cargar, comprobar, reponer, borrar, servir };

const avisar = (mensaje: string): void => void process.stdout.write(`${mensaje}\n`);

async function ejecutar(): Promise<void> {
  const opciones = { dia: { type: 'string' }, queseria: { type: 'boolean' }, carniceria: { type: 'boolean' } } as const;
  const { values, positionals } = parseArgs({ options: opciones, allowPositionals: true });
  const orden = ORDENES[positionals[0] ?? ''];
  if (!orden) throw new Error(`Diga la orden: ${Object.keys(ORDENES).join(', ')}.`);
  await orden({
    entorno: leerEntorno(process.env),
    dia: values.dia,
    queseria: values.queseria,
    carniceria: values.carniceria,
    avisar,
  });
}

try {
  await ejecutar();
} catch (error) {
  console.error(mensajeDeError(error));
  process.exit(1);
}
