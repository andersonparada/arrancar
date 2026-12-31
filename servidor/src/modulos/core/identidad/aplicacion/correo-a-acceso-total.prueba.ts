import { describe, expect, it } from 'vitest';
import { CorreoAAccesoTotal, type DependenciasDeCorreoAAccesoTotal } from './correo-a-acceso-total.js';

const ID = (letra: string) =>
  `${letra.repeat(8)}-${letra.repeat(4)}-4${letra.repeat(3)}-8${letra.repeat(3)}-${letra.repeat(12)}`;
const [PIDE, DUENA, EXTERNO] = [ID('a'), ID('b'), ID('c')];
const operador = { cuentaId: 'cuenta', empresaId: 'empresa', usuarioId: PIDE, esSuperacceso: false };

/** Todos con correo y activos: solo importa a quiénes se escribe. */
function correo(destinos: string[]) {
  const usuarios = {
    buscar: async (id: { valor: string }) => ({
      instantanea: () => ({
        ...{ activo: true, nombres: id.valor, apellidos: '', nombreDeUsuario: { valor: id.valor } },
        correo: { valor: `${id.valor}@finca.com.gt` },
      }),
    }),
  };
  return new CorreoAAccesoTotal({
    bandeja: {
      encolar: async (_: unknown, mensaje: { destinatarios: { origenId: string }[] }) => {
        destinos.push(...mensaje.destinatarios.map((uno) => uno.origenId));
      },
    },
    unidadDeTrabajo: { aislar: <T>(trabajo: () => Promise<T>) => trabajo() },
    avisos: { conAccesoTotal: async () => [PIDE, DUENA, EXTERNO] },
    usuarios,
  } as unknown as DependenciasDeCorreoAAccesoTotal);
}

const redactar = async () => ({}) as never;

describe('CorreoAAccesoTotal', () => {
  it('escribe a los preferidos y, si ninguno queda, a todos; nunca a quien se excluye', async () => {
    const preferidos: string[] = [];
    await correo(preferidos).enviar(operador, { redactar, excepto: PIDE, preferir: async () => [DUENA] });
    const nadie: string[] = [];
    await correo(nadie).enviar(operador, { redactar, excepto: PIDE, preferir: async () => [] });

    expect(preferidos).toEqual([DUENA]);
    expect(nadie.sort()).toEqual([DUENA, EXTERNO]);
  });
});
