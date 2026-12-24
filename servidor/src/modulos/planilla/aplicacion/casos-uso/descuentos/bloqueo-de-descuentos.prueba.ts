import { sinSegundaPersona } from '../embargos/solicitudes-en-memoria.soporte.js';
import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDeDescuento } from '../../../dominio/datos-de-descuento.js';
import { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { DescuentoDto, SolicitudDeDescuento, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { EditarDescuento, type DependenciasDeEdicionDeDescuentos } from './editar-descuento.js';
import { TerminarDescuento, type DependenciasDeCierreDeDescuentos } from './terminar-descuento.js';

/** Editar y terminar leen el descuento con la fila bloqueada, como pagar y anular (CWE-362, §31.1.1). */

const operador = { empresaId: 'e', usuarioId: 'u' } as Operador;
const vista: VistaDeDescuentos = {
  verMontos: true,
  verEmbargos: false,
  pagarAnticipos: false,
  condonarAnticipos: true,
};
const ID = '0197c0a0-0000-7000-8000-000000000001';

const datos = (cambios: Partial<DatosDeDescuento> = {}): DatosDeDescuento => ({
  trabajadorId: 't1',
  conceptoId: 'c1',
  clase: 'deuda_con_el_patrono',
  forma: 'cuota',
  cuotaCentavos: 10_000,
  porcentaje: null,
  montoTotalCentavos: 100_000,
  fechaDeInicio: '2026-03-01',
  juzgado: null,
  expediente: null,
  fechaDeNotificacion: null,
  beneficiarioTerceroId: null,
  autorizacionEscrita: true,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  enLaLiquidacion: null,
  montoEnLaLiquidacionCentavos: null,
  alcanzaIndemnizacion: false,
  subtipoDeDeuda: 'prestamo',
  constancia: { tipo: 'documento_firmado', numero: 'P-1', fecha: null, archivoId: null },
  periodosMinimosDelPlan: null,
  ...cambios,
});

const dto = {
  id: ID,
  clase: 'deuda_con_el_patrono',
  saldo: '1000.00',
  registradoPor: 'otro',
  pagadoPor: null,
} as DescuentoDto;

function armar() {
  const entidad = DescuentoProgramado.crear(Identificador.nuevo(), {
    datos: datos(),
    ubicacion: { localidadId: 'loc', grupoDePagoId: 'grupo' },
  });
  const bloquear = vi.fn(async () => entidad);
  const buscar = vi.fn(async () => entidad);
  const auditadas: Array<{ accion: string; motivo?: string }> = [];
  const dependencias = {
    unidadDeTrabajo: { ejecutar: (_: Operador, accion: () => Promise<unknown>) => accion() },
    auditoria: { registrar: async (entrada: { accion: string; motivo?: string }) => void auditadas.push(entrada) },
    descuentos: { bloquear, buscar, guardar: async () => undefined },
    solicitudes: sinSegundaPersona(),
    consultas: {
      obtener: async () => dto,
      documentosRepetidos: async () => ({ total: 0, visibles: [] }),
      tieneAplicaciones: async () => false,
      conceptoDeLaClase: async () => 'c1',
      terceroDelTrabajador: async () => 'tercero',
      ubicacionDeLaFicha: async () => ({ localidadId: 'l', grupoDePagoId: 'g' }),
      tieneRelacionEn: async () => true,
    },
    politicas: {
      separacionDeFunciones: async () => 'avisar',
      periodosMinimos: async () => 5,
      tratamientoDeCondonacion: async () => 'solo_avisar',
      aumentoDeDeuda: async () => 'avisar',
      diasDeInicioLejano: async () => 90,
      valesDelPeriodo: async () => false,
    },
    reloj: { hoy: async () => '2026-05-01' },
    condonaciones: { agregar: async () => undefined },
    entregas: { vigenteDe: async () => null },
    novedadesDeDescuentos: { agregar: async () => [] },
    eventos: { publicar: async () => undefined },
  };
  return { dependencias, bloquear, buscar, auditadas };
}

describe('editar y terminar bloquean la fila del descuento', () => {
  it('terminar lo lee con bloqueo y no sin él', async () => {
    const { dependencias, bloquear, buscar } = armar();
    const caso = new TerminarDescuento(dependencias as unknown as DependenciasDeCierreDeDescuentos);

    await caso.ejecutar(operador, { descuentoId: ID, motivo: 'Se pagó por otro medio', vista });

    expect(bloquear).toHaveBeenCalledTimes(1);
    expect(buscar).not.toHaveBeenCalled();
  });

  it('editar lo lee con bloqueo y guarda en la auditoría el motivo recortado', async () => {
    const { dependencias, bloquear, buscar, auditadas } = armar();
    const caso = new EditarDescuento(dependencias as unknown as DependenciasDeEdicionDeDescuentos);
    const solicitud: SolicitudDeDescuento = {
      trabajadorId: 't1',
      clase: 'deuda_con_el_patrono',
      forma: 'cuota',
      cuota: '100.00',
      montoTotal: '500.00',
      fechaDeInicio: '2026-03-01',
      autorizacionEscrita: true,
      subtipoDeDeuda: 'prestamo',
      constanciaTipo: 'documento_firmado',
      constanciaNumero: 'P-1',
    };

    await caso.ejecutar(operador, {
      descuentoId: ID,
      solicitud,
      vista,
      motivo: '   Se corrige el monto de la deuda   ',
    });

    expect(bloquear).toHaveBeenCalledTimes(1);
    expect(buscar).not.toHaveBeenCalled();
    expect(auditadas).toEqual([
      expect.objectContaining({ accion: 'corregir', motivo: 'Se corrige el monto de la deuda' }),
    ]);
  });
});
