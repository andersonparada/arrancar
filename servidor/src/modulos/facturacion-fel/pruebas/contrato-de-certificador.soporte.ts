import { describe, expect, it } from 'vitest';
import {
  FallaDeSalida,
  type ClienteHttpSaliente,
  type PeticionSaliente,
  type RespuestaSaliente,
} from '../../core/compartido/aplicacion/cliente-http-saliente.js';
import { Secreto } from '../../core/secretos/dominio/secreto.js';
import type { AccesoFel, CertificadorFel, EnvioFel } from '../aplicacion/puertos/certificador-fel.js';
import { documentoDePrueba } from './documentos-de-prueba.js';

export const accesoDePrueba = (): AccesoFel => ({
  ambiente: 'pruebas',
  nitDelEmisor: '12345679',
  credenciales: { llave: new Secreto('llave-muy-secreta') },
  tiempoMaximoMs: 30_000,
});

export const envioDePrueba: EnvioFel = { referencia: 'ref-1', xml: '<x/>', documento: documentoDePrueba() };

export const respuestaDe = (cuerpo: string, estado = 200): RespuestaSaliente => ({
  estado,
  tipo: 'application/json',
  cuerpo: Buffer.from(cuerpo),
  reintentarEnSegundos: estado === 429 ? 60 : null,
});

export function transporteQueContesta(contestar: () => RespuestaSaliente) {
  const peticiones: PeticionSaliente[] = [];
  const transporte: ClienteHttpSaliente = {
    enviar: async (peticion) => {
      peticiones.push(peticion);
      return contestar();
    },
  };
  return { transporte, peticiones };
}

const DUDOSAS: readonly [string, () => RespuestaSaliente][] = [
  ['un 500', () => respuestaDe('{"error":{"codigo":"X","mensaje":""}}', 500)],
  ['un 429', () => respuestaDe('', 429)],
  ['una página HTML con 200', () => respuestaDe('<html>mantenimiento</html>')],
  ['un cuerpo vacío', () => respuestaDe('')],
  ['un JSON que no es lo esperado', () => respuestaDe('{}')],
  [
    'un cuerpo cortado',
    () => {
      throw new FallaDeSalida('incierta', 'respuesta_cortada');
    },
  ],
  [
    'un error cualquiera del transporte',
    () => {
      throw new Error('llave-muy-secreta');
    },
  ],
];

/** Lo que toda clase de certificador tiene que cumplir, conteste lo que conteste el otro lado. */
export function probarContrato(nombre: string, crear: (transporte: ClienteHttpSaliente) => CertificadorFel): void {
  const emitir = (contestar: () => RespuestaSaliente) =>
    crear(transporteQueContesta(contestar).transporte).emitir(envioDePrueba, accesoDePrueba());

  describe(`contrato del certificador: ${nombre}`, () => {
    it.each(DUDOSAS)('ante %s queda incierto y sin nada secreto', async (_, contestar) => {
      const resultado = await emitir(contestar);

      expect(resultado.resultado).toBe('incierto');
      expect(JSON.stringify(resultado)).not.toContain('llave-muy-secreta');
    });

    it('solo dice que no llegó si la petición no salió', async () => {
      const resultado = await emitir(() => {
        throw new FallaDeSalida('no_llego', 'ECONNREFUSED');
      });

      expect(resultado).toEqual({ resultado: 'no_llego', motivo: 'ECONNREFUSED' });
    });

    it('llama por POST, con el tiempo del acceso y solo a sus hosts', async () => {
      const { transporte, peticiones } = transporteQueContesta(() => respuestaDe(''));

      await crear(transporte).emitir(envioDePrueba, accesoDePrueba());

      const [peticion] = peticiones;
      expect(peticion).toMatchObject({ metodo: 'POST', tiempoMaximoMs: 30_000 });
      expect(peticion!.hostsPermitidos).toContain(peticion!.destino.host);
    });
  });
}
