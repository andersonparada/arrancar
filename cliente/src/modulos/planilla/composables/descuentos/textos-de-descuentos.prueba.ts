import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { errorDelMotivo } from './cierre-de-descuento';
import { resumenDelPagoDeAnticipo, resumenDelRegistroPorPagar } from './resumen-de-anticipo';
import { pagoVacio } from './edicion-de-anticipo';
import {
  AYUDA_DE_CLASE,
  ayudaDeLaFechaDeInicio,
  NOMBRES_DE_CLASE,
  detallesDeDescuento,
  formatearPorcentaje,
  textoDeAnticipoRegistrado,
  textoDelCobro,
} from './textos-de-descuentos';
import { resumenDelCierre } from './resumen-del-cierre';

beforeEach(() => setActivePinia(createPinia()));

const base = {
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '100.00',
  porcentaje: null,
  montoTotal: '500.00',
  descontado: '100.00',
  saldo: '400.00',
  fechaDeInicio: '2026-12-01',
  juzgado: null,
  expediente: null,
  motivo: null,
  formaDePago: null,
} as Descuento;

describe('textos de las clases', () => {
  it('toda clase tiene nombre y ayuda; la deuda con el patrono explica el art. 61 y no obligar a comprar', () => {
    for (const clase of Object.keys(NOMBRES_DE_CLASE) as (keyof typeof NOMBRES_DE_CLASE)[]) {
      expect(AYUDA_DE_CLASE[clase].length).toBeGreaterThan(20);
    }
    const ayuda = AYUDA_DE_CLASE.deuda_con_el_patrono;
    expect(ayuda).toContain('descuento propio');
    expect(ayuda).toContain('art. 61');
    expect(ayuda).toContain('No se puede obligar');
  });
});

describe('textoDelCobro', () => {
  it('dice la cuota, el tope mensual o el porcentaje, y nada sin ver montos', () => {
    expect(textoDelCobro({ ...base, forma: 'porcentaje', porcentaje: '10.0000', cuota: null })).toBe(
      '10.00 % de lo embargable',
    );
    expect(textoDelCobro({ ...base, forma: 'cuota' })).toContain('por planilla');
    expect(textoDelCobro({ ...base, forma: 'monto_mensual' })).toContain('por mes');
    expect(textoDelCobro({ ...base, cuota: null })).toBe('');
  });
});

describe('detallesDeDescuento', () => {
  it('muestra monto total, descontado y saldo cuando se ven montos', () => {
    const etiquetas = detallesDeDescuento(base, 'Ana').map((d) => d.etiqueta);
    expect(etiquetas).toEqual(
      expect.arrayContaining(['Persona', 'Desde', 'Cobro', 'Monto total', 'Descontado', 'Saldo']),
    );
  });

  it('sin ver montos no hay dinero ni saldo', () => {
    const sinMontos = { ...base, cuota: null, montoTotal: null, descontado: null, saldo: null };
    const etiquetas = detallesDeDescuento(sinMontos, null).map((d) => d.etiqueta);
    expect(etiquetas).toEqual(['Desde']);
  });

  it('una deuda con el patrono dice de qué es y su documento; lo abonado sale solo si hay', () => {
    const deuda = {
      ...base,
      clase: 'deuda_con_el_patrono',
      subtipoDeDeuda: 'tienda_o_comisariato',
      constanciaTipo: 'documento_de_venta',
      constanciaNumero: 'A-123',
      constanciaFecha: null,
      abonado: '50.00',
    } as Descuento;
    const detalles = detallesDeDescuento(deuda, null);
    expect(detalles.find((d) => d.etiqueta === 'La deuda es de')?.valor).toContain('tienda');
    expect(detalles.find((d) => d.etiqueta === 'Documento')?.valor).toContain('A-123');
    expect(detalles.find((d) => d.etiqueta === 'Abonado')?.valor).toContain('50.00');
    const sinAbonos = detallesDeDescuento({ ...deuda, abonado: '0.00' }, null).map((d) => d.etiqueta);
    expect(sinAbonos).not.toContain('Abonado');
  });
});

describe('el finiquito en la tarjeta', () => {
  const embargo = { ...base, clase: 'embargo_alimentos', enLaLiquidacion: 'monto_ordenado' } as Descuento;

  it('dice cómo se retiene en el finiquito, con el monto y la indemnización', () => {
    const detalles = detallesDeDescuento(
      { ...embargo, montoEnLaLiquidacion: '800.00', alcanzaIndemnizacion: true },
      null,
    );
    const valor = detalles.find((d) => d.etiqueta === 'En el finiquito')?.valor ?? '';
    expect(valor).toContain('Un monto que la orden fija');
    expect(valor).toContain('800.00');
    expect(valor).toContain('alcanza la indemnización');
  });

  it('un embargo terminado por el fin de la relación avisa que hay que confirmarlo con el juzgado', () => {
    const detalles = detallesDeDescuento({ ...embargo, terminadoPor: 'fin_de_la_relacion' }, null);
    expect(detalles.find((d) => d.etiqueta === 'Cómo terminó')?.valor).toContain('juzgado');
    expect(
      detallesDeDescuento({ ...embargo, terminadoPor: 'cubierto' }, null).some((d) => d.etiqueta === 'Cómo terminó'),
    ).toBe(false);
  });

  it('un descuento sin medida no agrega líneas del finiquito', () => {
    expect(detallesDeDescuento(base, null).some((d) => d.etiqueta === 'En el finiquito')).toBe(false);
  });
});

describe('cierre', () => {
  it('terminar un anticipo con saldo avisa que se perdona y qué hace el sistema según la empresa', () => {
    const lineas = resumenDelCierre(base, 'terminar').join(' ');
    expect(lineas).toContain('se perdona');
    expect(lineas).toContain('permiso de condonar');
    expect(lineas).toContain('ingreso afecto a IGSS e ISR');
    expect(lineas).toContain('en la próxima planilla');
    const avisando = resumenDelCierre(base, 'terminar', {
      tratamientos: { general: 'solo_avisar', danos: 'solo_avisar' },
    });
    expect(avisando.join(' ')).toContain('pendiente para su contador');
  });

  it('un embargo sin saldo no habla de condonar', () => {
    const embargo = { ...base, clase: 'embargo_comun' } as Descuento;
    expect(resumenDelCierre(embargo, 'terminar').join(' ')).not.toContain('condona');
  });

  it('anular un anticipo pagado por Bancos dice que Bancos anula su movimiento', () => {
    const pagado = { ...base, formaDePago: 'transferencia' } as Descuento;
    expect(resumenDelCierre(pagado, 'anular').join(' ')).toContain('Bancos anulará');
    const efectivo = { ...base, formaDePago: 'efectivo_sin_banco' } as Descuento;
    expect(resumenDelCierre(efectivo, 'anular').join(' ')).not.toContain('Bancos anulará');
  });

  const deuda = { ...base, clase: 'deuda_con_el_patrono', subtipoDeDeuda: 'danos' } as Descuento;

  it('anular una deuda pide elegir por qué, sin proponer nada', () => {
    expect(resumenDelCierre(deuda, 'anular').join(' ')).toContain('Elija si se registró por error');
  });

  it('por error no se condona y en daños se reversan las partidas', () => {
    const texto = resumenDelCierre(deuda, 'anular', { causa: 'registro_por_error' }).join(' ');
    expect(texto).toContain('No se le perdona nada');
    expect(texto).toContain('reversa las partidas');
  });

  it('perdonar un daño aceptado recuerda que se parece a un beneficio', () => {
    const texto = resumenDelCierre(deuda, 'anular', { causa: 'condonacion' }).join(' ');
    expect(texto).toContain('se perdona');
    expect(texto).toContain('beneficio');
  });

  it('el motivo lleva de 10 a 300 letras', () => {
    expect(errorDelMotivo('corto')).toContain('al menos 10');
    expect(errorDelMotivo('x'.repeat(301))).toContain('hasta 300');
    expect(errorDelMotivo('Se pagó por otro medio')).toBeNull();
  });
});

describe('anticipo', () => {
  it('uno por pagar lo dice y pide que otra persona lo pague', () => {
    const sinPlan = { cuota: null, montoTotal: null };
    expect(textoDeAnticipoRegistrado({ estado: 'por_pagar', ...sinPlan })).toContain('por pagar');
    expect(textoDeAnticipoRegistrado({ estado: 'vigente', ...sinPlan })).toContain('pagado');
  });

  it('después de registrar muestra el plan que fijó el servidor', () => {
    const texto = textoDeAnticipoRegistrado({ estado: 'vigente', cuota: '100.00', montoTotal: '500.00' });
    expect(texto).toContain('5 planillas');
  });

  it('el resumen con el plan del servidor dice la cuota y las planillas, o el porcentaje', () => {
    const base = {
      persona: 'Ana',
      monto: '500',
      pago: { ...pagoVacio('efectivo_sin_banco'), pagador: 'Luis' },
      medios: { cuentas: [], chequeras: [] },
    };
    const plan = {
      monto: '500.00',
      forma: 'cuota' as const,
      cuota: '71.43',
      porcentaje: null,
      planillas: 7,
      periodosMinimos: 7,
    };
    expect(resumenDelPagoDeAnticipo({ ...base, plan })).toContain('en 7 planillas, a Q');
    expect(resumenDelPagoDeAnticipo({ ...base, plan: { ...plan, cuota: '500.00', planillas: 1 } })).toContain(
      'todo en la primera planilla',
    );
    const porcentaje = { ...plan, forma: 'porcentaje' as const, cuota: null, porcentaje: '10.0000', planillas: null };
    expect(resumenDelPagoDeAnticipo({ ...base, plan: porcentaje })).toContain('10.00 % de la base');
  });

  it('el resumen sin cuota ni plan dice una frase general o la primera planilla con autorización', () => {
    const base = {
      persona: 'Ana',
      monto: '500',
      pago: { ...pagoVacio('efectivo_sin_banco'), pagador: 'Luis' },
      medios: { cuentas: [], chequeras: [] },
    };
    expect(resumenDelPagoDeAnticipo({ ...base, autorizacionEscrita: false })).toContain('plazo mínimo de la empresa');
    expect(resumenDelPagoDeAnticipo({ ...base, autorizacionEscrita: true })).toContain('primera planilla');
  });

  it('el resumen del pago dice cuánto, a quién, de dónde y en cuántas planillas', () => {
    const resumen = resumenDelPagoDeAnticipo({
      persona: 'Ana',
      monto: '500',
      pago: { ...pagoVacio(), forma: 'transferencia', cuentaBancariaId: 'c1' },
      medios: { cuentas: [{ valor: 'c1', texto: 'Monetaria · Banco' }], chequeras: [] },
      cuota: '100',
    });
    expect(resumen).toContain('Ana');
    expect(resumen).toContain('Monetaria · Banco');
    expect(resumen).toContain('5 planillas');
  });

  it('en efectivo sin banco recuerda pedir firma o huella', () => {
    const resumen = resumenDelPagoDeAnticipo({
      persona: 'Ana',
      monto: '300',
      pago: { ...pagoVacio(), forma: 'efectivo_sin_banco', pagador: 'Luis' },
      medios: { cuentas: [], chequeras: [] },
    });
    expect(resumen).toContain('Luis');
    expect(resumen).toContain('firme o ponga huella');
  });

  it('al registrar con medio avisa que puede quedar por pagar; al pagar no lo dice', () => {
    const datos = {
      persona: 'Ana',
      monto: '300',
      pago: { ...pagoVacio(), forma: 'efectivo_sin_banco' as const, pagador: 'Luis' },
      medios: { cuentas: [], chequeras: [] },
    };
    expect(resumenDelPagoDeAnticipo({ ...datos, alRegistrar: true })).toContain(
      'queda por pagar y lo paga otra persona',
    );
    expect(resumenDelPagoDeAnticipo(datos)).not.toContain('queda por pagar');
  });

  it('sin medio dice que queda por pagar, que lo paga quien tenga acceso a Bancos y que se descuenta al entregarlo', () => {
    const resumen = resumenDelRegistroPorPagar({ persona: 'Ana', monto: '500', cuota: '100' });
    expect(resumen).toContain('queda por pagar; lo paga quien tenga acceso a Bancos');
    expect(resumen).toContain('Se descontará cuando se entregue');
    expect(resumen).toContain('5 planillas');
    expect(resumen).not.toContain('Se entrega');
    expect(resumen).not.toContain('firme o ponga huella');
  });
});

describe('porcentaje con el formato de la empresa', () => {
  it('lleva dos decimales, o cuatro si el valor trae más', () => {
    expect(formatearPorcentaje('12.5')).toBe('12.50 %');
    expect(formatearPorcentaje('12.3456')).toBe('12.3456 %');
  });

  it('la deuda con el patrono habla de la tienda o comisariato de la empresa', () => {
    expect(AYUDA_DE_CLASE.deuda_con_el_patrono).toContain('tienda o comisariato de la empresa');
    expect(AYUDA_DE_CLASE.deuda_con_el_patrono).not.toContain('finca');
  });
});

describe('ayuda de la fecha de inicio', () => {
  const orden = { clase: 'embargo_comun', fechaDeInicio: '2026-03-10', fechaDeNotificacion: '2026-03-01' } as const;

  it('en un embargo notificado antes de su inicio pide confirmarlo', () => {
    expect(ayudaDeLaFechaDeInicio(orden)).toContain('Confirme que el juzgado fijó ese inicio');
  });

  it('sin notificación anterior, o sin ser embargo, da la ayuda de la clase', () => {
    expect(ayudaDeLaFechaDeInicio({ ...orden, fechaDeNotificacion: '2026-03-10' })).toBeUndefined();
    expect(ayudaDeLaFechaDeInicio({ ...orden, fechaDeNotificacion: '' })).toBeUndefined();
    expect(ayudaDeLaFechaDeInicio({ ...orden, clase: 'anticipo' })).toContain('pago en exceso');
  });
});
