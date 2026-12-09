import { beforeEach, describe, expect, it } from 'vitest';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { DocumentoContabilizadoEnPeriodoCerrado } from '../../../dominio/errores-de-contabilidad.js';
import { crearEscenario, operador, solicitud } from '../../../pruebas/escenario-de-documentos-en-memoria.soporte.js';
import { EliminarDocumento } from './eliminar-documento.js';
import { GuardiaContableDeLaBaja } from './guardia-contable-de-la-baja.js';
import { RegistrarDocumento } from './registrar-documento.js';

let e = crearEscenario();
let documentoId = '';
const preguntadas: string[] = [];

/** Contabilidad con los meses hasta `ultimoDiaCerrado` cerrados; guarda las fechas por las que preguntan. */
const contabilidadCerradaHasta = (ultimoDiaCerrado: string): PeriodosContables => ({
  estadoDe: async (_operador, fecha) => {
    preguntadas.push(fecha);
    return { abierta: fecha > ultimoDiaCerrado, primerDiaAbierto: null, definitiva: false };
  },
});

const eliminar = (periodos?: PeriodosContables) =>
  new EliminarDocumento({
    ...e.dependencias,
    repositorio: e.guardados,
    guardiaContable: periodos && new GuardiaContableDeLaBaja(periodos, e.dependencias.empresa),
  }).ejecutar(operador, { documentoId });

beforeEach(async () => {
  e = crearEscenario();
  preguntadas.length = 0;
  await new RegistrarDocumento(e.dependencias).ejecutar(operador, {
    solicitud: solicitud({ fechaEmision: '2026-10-01' }),
    puedeAjustarRetenciones: false,
  });
  const documento = e.repositorio.agregados[0]!;
  documentoId = documento.id;
  e.guardados.sembrar(documento);
});

describe('eliminar un documento y el mes contable', () => {
  it('con el mes de su fecha de efecto cerrado en Contabilidad se rechaza y no se borra nada', async () => {
    await expect(eliminar(contabilidadCerradaHasta('2026-10-31'))).rejects.toBeInstanceOf(
      DocumentoContabilizadoEnPeriodoCerrado,
    );

    expect(preguntadas).toEqual(['2026-10-01']);
    expect(e.auditoria.entradas).toHaveLength(0);
  });

  it('con el mes abierto se elimina', async () => {
    await eliminar(contabilidadCerradaHasta('2026-09-30'));

    expect(e.auditoria.entradas).toHaveLength(1);
  });

  it('un documento emitido antes del inicio pregunta por la fecha de inicio, que es su fecha de efecto', async () => {
    e.empresa.fechaDeInicioDeLaEmpresa = '2026-12-01';

    await expect(eliminar(contabilidadCerradaHasta('2026-12-31'))).rejects.toBeInstanceOf(
      DocumentoContabilizadoEnPeriodoCerrado,
    );

    expect(preguntadas).toEqual(['2026-12-01']);
  });

  it('sin la guardia (sin Contabilidad) se elimina como siempre', async () => {
    await eliminar();

    expect(e.auditoria.entradas).toHaveLength(1);
  });
});
