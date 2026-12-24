import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { InicioConPartidas } from '../../../dominio/errores.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { CuentasEnMemoria } from '../../../pruebas/dobles-de-cuentas.js';
import { CargaInicialFija, IniciosEnMemoria } from '../../../pruebas/dobles-de-inicio.js';
import type { SolicitudDeInicio } from '../../dto/inicio.dto.js';
import { GuardarInicio } from './guardar-inicio.js';

const operador = operadorDePrueba();
let pedidos: string[];
let auditoria: AuditoriaEnMemoria;
let inicios: IniciosEnMemoria;
let carga: CargaInicialFija;
let guardarInicio: GuardarInicio;

const solicitud = (cambios: Partial<SolicitudDeInicio> = {}): SolicitudDeInicio => ({
  fecha: '2026-02-01',
  caso: 'desde_la_carga',
  mascara: '9.9.99.99',
  plantilla: null,
  firmaRepresentante: null,
  firmaContador: null,
  registroDelContador: null,
  ...cambios,
});

const guardar = (cambios: Partial<SolicitudDeInicio> = {}) => guardarInicio.ejecutar(operador, solicitud(cambios));

/** Las aperturas de mentira: anotan el pedido y marcan o desmarcan el inicio. */
const aperturas = {
  armar: {
    ejecutar: async (_operador: unknown, inicio: InicioContable) => {
      pedidos.push('armar');
      inicio.marcarIniciada({ en: new Date('2026-02-02T12:00:00Z'), por: 'usuario-1', modulos: [] });
      return 1;
    },
  },
  cancelar: {
    ejecutar: async (_operador: unknown, { inicio }: { inicio: InicioContable }) => {
      pedidos.push('cancelar');
      inicio.desmarcarIniciada();
      return 1;
    },
  },
};

/** Inicia «posterior» al 01/02 y después la carga se mueve a esa misma fecha. */
beforeEach(async () => {
  auditoria = new AuditoriaEnMemoria();
  inicios = new IniciosEnMemoria();
  carga = new CargaInicialFija({ fechaDeInicio: '2026-01-01', cerrada: true });
  pedidos = [];
  guardarInicio = new GuardarInicio({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: inicios,
    cuentas: new CuentasEnMemoria(),
    cargaInicial: carga,
    auditoria,
    aperturas,
    marco: { ejecutar: async () => {} },
    resueltas: { listar: async () => [] },
    hechos: { reabrirLosSinPartida: async () => void pedidos.push('reabrir') },
  });
  await guardar({ caso: 'posterior' });
  carga.estado = { fechaDeInicio: '2026-02-01', cerrada: true };
  pedidos = [];
});

describe('cambiar la fecha o el caso vuelve a evaluar lo que quedó fuera (CT-FI-a)', () => {
  it('con solo otro caso cancela, reabre los hechos, arma de nuevo y audita', async () => {
    await guardar();

    expect(pedidos).toEqual(['cancelar', 'reabrir', 'armar']);
    expect(auditoria.acciones()).toEqual(['contabilidad.inicio:corregir']);
  });

  it('con partidas, cambiar solo el caso se rechaza sin cancelar, reabrir ni auditar', async () => {
    inicios.conPartidasContabilizadas = true;

    const cambio = guardar();

    await expect(cambio).rejects.toThrow(InicioConPartidas);
    await expect(cambio).rejects.toThrow('devuélvale en la carga inicial la que tenía');
    expect(pedidos).toEqual([]);
    expect(auditoria.acciones()).toEqual([]);
  });

  it('cambiar solo los firmantes no reabre nada, aunque haya partidas', async () => {
    inicios.conPartidasContabilizadas = true;
    carga.estado = { fechaDeInicio: '2026-01-01', cerrada: true };

    await guardar({ caso: 'posterior', firmaContador: 'Luis Gómez', registroDelContador: '1234' });

    expect(pedidos).toEqual([]);
  });
});
