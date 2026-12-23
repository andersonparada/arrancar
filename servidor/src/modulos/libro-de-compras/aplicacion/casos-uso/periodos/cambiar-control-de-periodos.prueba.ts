import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CambiarControlDePeriodos } from './cambiar-control-de-periodos.js';
import type { DependenciasDePeriodos } from './dependencias-de-periodos.js';

const OPERADOR = { cuentaId: 'c', empresaId: 'e', usuarioId: 'u' } as Operador;

function preparar() {
  const cambios: Array<[boolean, string]> = [];
  const auditados: unknown[] = [];
  let encendido = false;
  const casoDeUso = new CambiarControlDePeriodos({
    unidadDeTrabajo: { ejecutar: (_contexto: unknown, trabajo: () => unknown) => trabajo() },
    auditoria: { registrar: async (entrada: unknown) => void auditados.push(entrada) },
    ajuste: {
      detalle: async () => ({ encendido, actualizadoEn: null, actualizadoPor: null }),
      establecer: async (valor: boolean, motivo: string) => {
        encendido = valor;
        cambios.push([valor, motivo]);
      },
    },
  } as unknown as DependenciasDePeriodos);
  return { casoDeUso, cambios, auditados };
}

describe('CambiarControlDePeriodos', () => {
  it('encender y apagar exigen el motivo', () => {
    const { casoDeUso, cambios } = preparar();

    for (const encendido of [true, false])
      expect(() => casoDeUso.ejecutar(OPERADOR, { encendido, motivo: '  ' })).toThrow();
    expect(cambios).toEqual([]);
  });

  it('entrega el motivo al ajuste y lo audita', async () => {
    const { casoDeUso, cambios, auditados } = preparar();

    await casoDeUso.ejecutar(OPERADOR, { encendido: true, motivo: ' Lo pide el contador ' });

    expect(cambios).toEqual([[true, 'Lo pide el contador']]);
    expect(auditados).toMatchObject([{ motivo: 'Lo pide el contador', anterior: { encendido: false } }]);
  });
});
