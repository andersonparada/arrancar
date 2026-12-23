import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { CierreDelDescuento, DatosDeDescuento } from './datos-de-descuento.js';
import { propioDeLaClase } from './datos-de-descuento.soporte.js';
import { DescuentoProgramado } from './descuento-programado.js';
import {
  AnticipoInvalido,
  AnticipoNoEstaPorPagar,
  AnticipoPagadoNoSeCorrige,
  DescuentoInvalido,
  DescuentoNoVigente,
  DescuentoSinAutorizacion,
  DescuentoYaAnulado,
  DescuentoYaTerminado,
  MontoTotalNoSeQuita,
  MontoTotalObligatorio,
} from './errores-de-descuento.js';

const A_MANO: CierreDelDescuento = { causa: 'manual', abonoId: null };
const UBICACION = { localidadId: 'loc', grupoDePagoId: 'grupo' };
const EMPRESA = Identificador.nuevo<'Empresa'>();

const prestamo = (cambios: Partial<DatosDeDescuento> = {}): DatosDeDescuento => ({
  trabajadorId: 't1',
  conceptoId: 'c1',
  clase: 'prestamo_de_tercero',
  forma: 'cuota',
  cuotaCentavos: 20_000,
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
  ...propioDeLaClase(cambios.clase ?? 'prestamo_de_tercero'),
  ...cambios,
});

const embargo = (cambios: Partial<DatosDeDescuento> = {}): DatosDeDescuento =>
  prestamo({
    clase: 'embargo_comun',
    autorizacionEscrita: false,
    montoTotalCentavos: null,
    juzgado: 'Juzgado Primero de Familia',
    expediente: '01234-2026-00001',
    fechaDeNotificacion: '2026-02-20',
    enLaLiquidacion: 'no_alcanza',
    ...cambios,
  });

const crear = (datos: DatosDeDescuento) => DescuentoProgramado.crear(EMPRESA, { datos, ubicacion: UBICACION });
const ANULACION = { fecha: '2026-03-01', usuarioId: 'quien-anula' };

describe('descuento programado: lo escrito', () => {
  it('nace vigente, con la ubicación de la persona', () => {
    const descuento = crear(prestamo());

    expect(descuento.instantanea()).toMatchObject({ estado: 'vigente', motivo: null, ...UBICACION });
  });

  it('un voluntario exige la autorización escrita del trabajador', () => {
    expect(() => crear(prestamo({ autorizacionEscrita: false }))).toThrow(DescuentoSinAutorizacion);
    expect(() => crear(prestamo({ clase: 'otro_voluntario', autorizacionEscrita: false }))).toThrow(
      DescuentoSinAutorizacion,
    );
  });

  it('la forma lleva solo lo suyo: cuota con monto, porcentaje con porcentaje', () => {
    expect(() => crear(prestamo({ cuotaCentavos: null }))).toThrow(DescuentoInvalido);
    expect(() => crear(prestamo({ cuotaCentavos: 0 }))).toThrow(DescuentoInvalido);
    expect(() => crear(prestamo({ porcentaje: '5.0000' }))).toThrow(DescuentoInvalido);
    expect(() => crear(prestamo({ forma: 'porcentaje', cuotaCentavos: null, porcentaje: '0' }))).toThrow(
      DescuentoInvalido,
    );
    expect(() => crear(prestamo({ forma: 'porcentaje', cuotaCentavos: null, porcentaje: '100.5' }))).toThrow(
      DescuentoInvalido,
    );
    expect(() => crear(prestamo({ forma: 'porcentaje', cuotaCentavos: null, porcentaje: '12.5000' }))).not.toThrow();
  });

  it('el monto total, si va, es mayor que cero; el anticipo siempre lo lleva', () => {
    expect(() => crear(prestamo({ montoTotalCentavos: 0 }))).toThrow(DescuentoInvalido);
    expect(() => crear(prestamo({ clase: 'anticipo', montoTotalCentavos: null }))).toThrow(MontoTotalObligatorio);
    expect(() => crear(prestamo({ clase: 'anticipo', autorizacionEscrita: false }))).not.toThrow();
  });

  it('la deuda con el patrono también lleva siempre su monto total (CT art. 99, §31.6 1)', () => {
    const sinTotal = prestamo({ clase: 'deuda_con_el_patrono', autorizacionEscrita: false, montoTotalCentavos: null });

    expect(() => crear(sinTotal)).toThrow(MontoTotalObligatorio);
    expect(() => crear({ ...sinTotal, montoTotalCentavos: 20_000 })).not.toThrow();
    expect(() => crear(prestamo({ clase: 'prestamo_de_tercero', montoTotalCentavos: null }))).not.toThrow();
    expect(new MontoTotalObligatorio().codigo).toBe('monto_total_obligatorio');
    expect(new MontoTotalObligatorio().detalles).toEqual({ campo: 'montoTotal' });
  });

  it('un anticipo se descuenta en cinco períodos como mínimo, salvo la autorización escrita (CT art. 99)', () => {
    const anticipo = (cambios: Partial<DatosDeDescuento>) =>
      prestamo({
        clase: 'anticipo',
        montoTotalCentavos: 50_000,
        cuotaCentavos: 10_000,
        autorizacionEscrita: false,
        ...cambios,
      });

    expect(() => crear(anticipo({}))).not.toThrow();
    expect(() => crear(anticipo({ cuotaCentavos: 10_001 }))).toThrow(AnticipoInvalido);
    expect(() => crear(anticipo({ cuotaCentavos: 50_000 }))).toThrow(AnticipoInvalido);
    expect(() => crear(anticipo({ forma: 'porcentaje', cuotaCentavos: null, porcentaje: '20' }))).toThrow(
      AnticipoInvalido,
    );
    expect(() => crear(anticipo({ cuotaCentavos: 50_000, autorizacionEscrita: true }))).not.toThrow();
  });

  it('un embargo lleva juzgado, expediente y fecha de notificación', () => {
    expect(() => crear(embargo())).not.toThrow();
    expect(() => crear(embargo({ juzgado: null }))).toThrow(DescuentoInvalido);
    expect(() => crear(embargo({ expediente: '  ' }))).toThrow(DescuentoInvalido);
    expect(() => crear(embargo({ fechaDeNotificacion: null }))).toThrow(DescuentoInvalido);
    expect(() => crear(embargo({ fechaDeNotificacion: '2026-02-30' }))).toThrow(DescuentoInvalido);
  });

  it('lo propio del embargo no va en los demás descuentos', () => {
    expect(() => crear(prestamo({ juzgado: 'Juzgado' }))).toThrow(DescuentoInvalido);
    expect(() => crear(prestamo({ incluyeBonificacion: true }))).toThrow(DescuentoInvalido);
  });

  it('los alimentos atrasados son solo del embargo por alimentos y con fecha real', () => {
    const alimentos = embargo({ clase: 'embargo_alimentos', alimentosAtrasadosDesde: '2025-05-01' });
    expect(() => crear(alimentos)).not.toThrow();
    expect(() => crear(embargo({ alimentosAtrasadosDesde: '2025-05-01' }))).toThrow(DescuentoInvalido);
    expect(() => crear({ ...alimentos, alimentosAtrasadosDesde: '2025-13-01' })).toThrow(DescuentoInvalido);
  });
});

describe('descuento programado: su ciclo de vida', () => {
  it('termina con su motivo y ya no se corrige ni se vuelve a terminar', () => {
    const descuento = crear(prestamo());
    descuento.terminar('Se pagó por otro medio', A_MANO);

    expect(descuento.instantanea()).toMatchObject({ estado: 'terminado', motivo: 'Se pagó por otro medio' });
    expect(() => descuento.terminar('Otra vez sin razón', A_MANO)).toThrow(DescuentoNoVigente);
    expect(() => descuento.corregir(prestamo())).toThrow(DescuentoNoVigente);
  });

  it('un anticipo con su pago registrado no se corrige', () => {
    const pago = {
      forma: 'efectivo_sin_banco' as const,
      fecha: '2026-03-02',
      movimientoId: null,
      pagador: 'Caja',
      pagadoPor: 'u1',
    };
    const anticipo = DescuentoProgramado.crear(EMPRESA, {
      datos: prestamo({ clase: 'anticipo', autorizacionEscrita: false }),
      ubicacion: UBICACION,
      pago,
    });

    expect(() => anticipo.corregir(prestamo({ clase: 'anticipo', cuotaCentavos: 5_000 }))).toThrow(
      AnticipoPagadoNoSeCorrige,
    );
    anticipo.terminar('Se pagó por otro medio', A_MANO);
    expect(anticipo.instantanea().estado).toBe('terminado');
  });

  it('se anula una vez', () => {
    const descuento = crear(prestamo());
    descuento.anular('Se capturó por error', ANULACION);
    expect(descuento.instantanea().estado).toBe('anulado');
    expect(() => descuento.anular('Otra vez sin razón', ANULACION)).toThrow(DescuentoYaAnulado);
  });

  it('un descuento terminado es un estado de cierre: no se anula y queda como estaba', () => {
    const descuento = crear(prestamo());
    descuento.terminar('Se pagó por otro medio', A_MANO);

    expect(() => descuento.anular('Se capturó por error', ANULACION)).toThrow(DescuentoYaTerminado);
    expect(descuento.instantanea()).toMatchObject({ estado: 'terminado', motivo: 'Se pagó por otro medio' });
  });

  it('solo avisa que cambió el estado si el caso de uso lo cambió', () => {
    const descuento = crear(prestamo());
    expect(descuento.cambioElEstado()).toBe(false);

    descuento.corregir(prestamo({ cuotaCentavos: 30_000 }));
    expect(descuento.cambioElEstado()).toBe(false);

    descuento.terminar('Se pagó por otro medio', A_MANO);
    expect(descuento.cambioElEstado()).toBe(true);
  });

  it('al corregir no cambian la persona ni la clase', () => {
    const descuento = crear(prestamo());
    const { constancia } = descuento.instantanea();
    descuento.corregir(prestamo({ trabajadorId: 'otro', clase: 'cuota_sindical', cuotaCentavos: 30_000, constancia }));

    expect(descuento.instantanea()).toMatchObject({
      trabajadorId: 't1',
      clase: 'prestamo_de_tercero',
      cuotaCentavos: 30_000,
    });
  });

  describe('corregir un anticipo o una deuda con el patrono (§31.5 2)', () => {
    const deuda = (monto: number | null = 100_000) =>
      DescuentoProgramado.crear(EMPRESA, {
        datos: prestamo({ clase: 'deuda_con_el_patrono', autorizacionEscrita: false, montoTotalCentavos: monto }),
        ubicacion: UBICACION,
      });
    const nueva = (monto: number | null) =>
      prestamo({ clase: 'deuda_con_el_patrono', autorizacionEscrita: false, montoTotalCentavos: monto });

    it('devuelve lo que deja de cobrar al bajar el monto total, y 0 si lo sube o lo deja igual', () => {
      expect(deuda().corregir(nueva(70_000))).toBe(30_000);
      expect(deuda().corregir(nueva(100_000))).toBe(0);
      expect(deuda().corregir(nueva(150_000))).toBe(0);
    });

    it('no se quita el monto total, y una cuota o un porcentaje en 0 se rechaza', () => {
      expect(() => deuda().corregir(nueva(null))).toThrow(MontoTotalNoSeQuita);
      expect(() => deuda().corregir({ ...nueva(100_000), cuotaCentavos: 0 })).toThrow(DescuentoInvalido);
      const porcentaje = { ...nueva(100_000), forma: 'porcentaje' as const, cuotaCentavos: null, porcentaje: '0' };
      expect(() => deuda().corregir(porcentaje)).toThrow(DescuentoInvalido);
    });

    it('una deuda sin monto total ya no nace (§31.6 1) y quitarlo al corregir sigue dando MontoTotalNoSeQuita', () => {
      expect(() => deuda(null)).toThrow(MontoTotalObligatorio);
      expect(() => deuda().corregir(nueva(null))).toThrow(MontoTotalNoSeQuita);
    });

    it('un préstamo de tercero baja su monto sin condonar', () => {
      expect(crear(prestamo()).corregir(prestamo({ montoTotalCentavos: 50_000 }))).toBe(0);
    });
  });

  describe('anticipo por pagar', () => {
    const porPagar = () =>
      DescuentoProgramado.crear(EMPRESA, {
        datos: prestamo({ clase: 'anticipo', autorizacionEscrita: false }),
        ubicacion: UBICACION,
        porPagar: true,
      });

    it('nace por pagar, sin pago, y no se corrige ni se termina hasta pagarlo', () => {
      const anticipo = porPagar();

      expect(anticipo.instantanea()).toMatchObject({ estado: 'por_pagar', pago: null });
      expect(() => anticipo.terminar('Se pagó por otro medio', A_MANO)).toThrow(DescuentoNoVigente);
    });

    it('al pagarlo pasa a vigente con su pago y quien lo pagó; solo se paga una vez', () => {
      const anticipo = porPagar();
      const pago = {
        forma: 'efectivo_sin_banco' as const,
        fecha: '2026-03-02',
        movimientoId: null,
        pagador: 'Caja',
        pagadoPor: 'u2',
      };
      anticipo.pagar(pago);

      expect(anticipo.instantanea()).toMatchObject({ estado: 'vigente', pago });
      expect(() => anticipo.pagar(pago)).toThrow(AnticipoNoEstaPorPagar);
    });

    it('un descuento vigente no se «paga»', () => {
      const pago = {
        forma: 'efectivo_sin_banco' as const,
        fecha: '2026-03-02',
        movimientoId: null,
        pagador: 'Caja',
        pagadoPor: 'u2',
      };

      expect(() => crear(prestamo()).pagar(pago)).toThrow(AnticipoNoEstaPorPagar);
    });

    it('un anticipo por pagar se puede anular', () => {
      const anticipo = porPagar();
      anticipo.anular('Se registró por error', ANULACION);

      expect(anticipo.instantanea().estado).toBe('anulado');
    });
  });
});
