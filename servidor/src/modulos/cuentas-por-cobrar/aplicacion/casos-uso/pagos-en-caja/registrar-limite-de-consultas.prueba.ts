import { describe, expect, it } from 'vitest';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { RegistrarLimiteDeConsultasSuperado } from './registrar-limite-de-consultas.js';

const operador = operadorDePrueba();
const superado = { consulta: 'buscar-clientes', limite: 60, ventana: '1 minuto' } as const;
const MINUTO = 60_000;

function armar() {
  const auditoria = new AuditoriaEnMemoria();
  const reloj = { ahora: 0 };
  const caso = new RegistrarLimiteDeConsultasSuperado({
    guardia: guardiaDePrueba(),
    auditoria,
    ahora: () => reloj.ahora,
  });
  return { auditoria, reloj, caso };
}

describe('límite de consultas superado (§24.8-N.2)', () => {
  it('una entrada por usuario y empresa cada 15 minutos, sin nada de lo buscado', async () => {
    const { auditoria, reloj, caso } = armar();
    await caso.ejecutar(operador, superado);
    reloj.ahora = 14 * MINUTO;
    await caso.ejecutar(operador, superado);
    expect(auditoria.entradas).toEqual([
      {
        recurso: 'cuentas-por-cobrar.consultas-de-clientes',
        registroId: operador.usuarioId,
        accion: 'limite_superado',
        anterior: superado,
      },
    ]);
    await caso.ejecutar({ ...operador, usuarioId: 'otro' }, superado);
    reloj.ahora = 15 * MINUTO;
    await caso.ejecutar(operador, superado);
    expect(auditoria.entradas).toHaveLength(3);
  });

  it('si no se pudo escribir, la siguiente vez lo intenta otra vez', async () => {
    const { auditoria, caso } = armar();
    const original = auditoria.registrar.bind(auditoria);
    auditoria.registrar = async () => {
      throw new Error('sin base');
    };
    await expect(caso.ejecutar(operador, superado)).rejects.toThrow('sin base');
    auditoria.registrar = original;
    await caso.ejecutar(operador, superado);
    expect(auditoria.entradas).toHaveLength(1);
  });
});
