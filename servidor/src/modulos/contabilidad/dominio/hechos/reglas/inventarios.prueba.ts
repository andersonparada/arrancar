import { describe, expect, it } from 'vitest';
import { catalogoDeReglasDeContabilizacion } from '../reglas-de-contabilizacion.js';
import type { ContextoDeReglas, EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

const COMUNES = { empresaId: 'e', documentoId: 'd', numero: 7, fecha: '2026-03-01', clase: 'x', bodegaId: 'b' };
const RENGLON = { movimientoId: 'm', articuloId: 'a', tipoDeInventario: 'mercaderia', costoCentavos: 1_000 };

const planDe = (nombre: string, datos: object, version = 2): PlanDeHecho => {
  const evento: EventoParaRegla = {
    id: 'ev',
    nombre: `inventarios.${nombre}`,
    version,
    datos: { ...COMUNES, ...datos },
    ocurridoEn: new Date('2026-03-01T12:00:00Z'),
  };
  return catalogoDeReglasDeContabilizacion().de(evento.nombre)!.planear(evento, contexto);
};

const partidaDe = (plan: PlanDeHecho) => {
  if (plan.tipo === 'en_espera') return plan.partidas[0]!;
  if (plan.tipo !== 'partida') throw new Error(`Sin partida: ${plan.tipo}`);
  return plan.partida;
};

/** «rol:llave debe/haber» de cada línea con monto. */
const lineas = (plan: PlanDeHecho) =>
  partidaDe(plan)
    .lineas.filter((l) => l.debe || l.haber)
    .map((l) => `${l.rol}:${l.llave ?? ''} ${l.debe}/${l.haber}`);

const salida = (destino: string, extra: object = {}) =>
  planDe('salida_registrada', {
    renglones: [RENGLON],
    destino,
    conceptoDeGastoId: null,
    localidadId: 'loc',
    departamentoId: null,
    ...extra,
  });

describe('Inventarios: entradas y devoluciones', () => {
  it('una recepción con líneas en el puente y otras no abona cada una donde quedó la compra', () => {
    const plan = planDe('entrada_registrada', {
      causa: 'compra',
      documentoDeCompraId: 'c',
      renglones: [
        { ...RENGLON, lineaEnPuente: true },
        { ...RENGLON, lineaEnPuente: false, conceptoDeGastoId: 'k', costoCentavos: 500 },
      ],
    });

    expect(lineas(plan)).toEqual([
      'inventario:mercaderia 1000/0',
      'inventario:mercaderia 500/0',
      'puente_compras_de_inventario: 0/1000',
      'gasto_por_concepto:k 0/500',
    ]);
    const segun = partidaDe(plan).segunElOrigen!;
    expect(segun.ejercicioAnterior.map((l) => `${l.rol} ${l.haber}`)).toEqual([
      'puente_compras_de_inventario 1000',
      'otros_ingresos 500',
    ]);
    expect(segun.recogidoPorLaApertura[1]!.rol).toBe('apertura_por_regularizar');
  });

  it('toda al puente no espera a la compra', () => {
    const renglones = [{ ...RENGLON, lineaEnPuente: true }];
    const plan = planDe('entrada_registrada', { causa: 'compra', documentoDeCompraId: 'c', renglones });

    expect(partidaDe(plan).segunElOrigen).toBeUndefined();
  });

  it.each([
    ['donacion_recibida', 'otros_ingresos'],
    ['otra', 'puente_compras_de_inventario'],
    ['aporte', undefined],
  ])('la entrada por %s usa solo su cuenta propia o su alternativa', (causa, alternativa) => {
    const plan = planDe('entrada_registrada', { causa, documentoDeCompraId: null, renglones: [RENGLON] });
    const haber = partidaDe(plan).lineas[1]!;

    expect(haber).toMatchObject({ rol: 'entradas_sin_compra', llave: causa, soloLlavePropia: true });
    expect(haber.alternativa?.rol).toBe(alternativa);
  });

  it('la devolución a proveedor saca el costo y su residuo del inventario', () => {
    const renglones = [{ ...RENGLON, lineaEnPuente: true, residuoCentavos: 3 }];

    expect(lineas(planDe('devolucion_a_proveedor', { renglones }))).toEqual([
      'puente_compras_de_inventario: 1000/0',
      'costo_de_ventas:mercaderia 3/0',
      'inventario:mercaderia 0/1003',
    ]);
  });

  it('un tipo vacío no usa la cuenta general', () => {
    const renglones = [{ ...RENGLON, tipoDeInventario: '' }];

    expect(() => planDe('entrada_registrada', { causa: 'otra', renglones })).toThrow('tipoDeInventario');
  });

  it('un evento de la versión 1 queda sin partida', () => {
    expect(planDe('entrada_registrada', { renglones: [RENGLON] }, 1).tipo).toBe('sin_partida');
  });
});

describe('Inventarios: salidas', () => {
  it.each([
    ['gasto', { conceptoDeGastoId: 'k' }, 'gasto_por_concepto:k 1000/0'],
    ['consumo_interno', {}, 'consumo_sin_concepto: 1000/0'],
    ['obra_de_activo_fijo', {}, 'construcciones_en_curso: 1000/0'],
    ['otro_modulo', { moduloDeDestino: 'ganaderia', conceptoDeGastoId: 'k' }, 'gasto_por_concepto:k 1000/0'],
  ])('destino %s', (destino, extra, debe) => {
    expect(lineas(salida(destino, extra))).toEqual([debe, 'inventario:mercaderia 0/1000']);
  });

  it('lo que asienta Cultivos queda sin partida, aunque traiga concepto', () => {
    expect(salida('otro_modulo', { moduloDeDestino: 'cultivos', conceptoDeGastoId: 'k' }).tipo).toBe('sin_partida');
  });

  it('otro módulo sin concepto ni regla queda con error', () => {
    expect(() => salida('otro_modulo', { moduloDeDestino: 'ganaderia' })).toThrow('ganaderia');
  });

  it('el retiro del dueño no es gasto y la muestra lleva su causa', () => {
    const especial = (causa: string) => lineas(planDe('salida_especial', { causa, renglones: [RENGLON] }))[0];

    expect(especial('retiro_del_dueno')).toBe('retiros_del_propietario: 1000/0');
    expect(especial('muestra')).toBe('donaciones_y_muestras:muestra 1000/0');
  });

  it('la venta asienta su costo', () => {
    const plan = planDe('salida_por_venta', { moduloDeOrigen: 'ventas', renglones: [RENGLON] }, 1);

    expect(plan.tipo).toBe('partida');
    expect(lineas(plan)).toEqual(['costo_de_ventas:mercaderia 1000/0', 'inventario:mercaderia 0/1000']);
  });

  it('la devolución de venta acredita el costo de ventas del tipo con que salió', () => {
    const renglones = [{ ...RENGLON, tipoDeInventarioOriginal: 'repuestos' }];

    expect(lineas(planDe('devolucion_de_venta', { renglones }, 1))[1]).toBe('costo_de_ventas:repuestos 0/1000');
  });
});

const ajuste = (...renglones: object[]) =>
  planDe('ajuste_aprobado', { numeroDeAjuste: 3, renglones: renglones.map((r) => ({ ...RENGLON, ...r })) });

describe('Inventarios: ajustes, deterioro y anulación', () => {
  it('el faltante sin soporte nunca usa la cuenta general', () => {
    const sin = partidaDe(ajuste({ causa: 'robo_o_hurto', conSoporte: false })).lineas[0]!;
    const con = partidaDe(ajuste({ causa: 'robo_o_hurto', conSoporte: true })).lineas[0]!;

    expect(sin).toMatchObject({ llave: 'sin_soporte', soloLlavePropia: true });
    expect(sin.alternativa).toEqual({ rol: 'perdidas_no_deducibles' });
    expect(con).toMatchObject({ llave: 'con_soporte' });
    expect(con.soloLlavePropia).toBeUndefined();
  });

  it.each([
    ['otros_ingresos', 'otros_ingresos: 0/1000'],
    ['menor_costo_de_ventas', 'costo_de_ventas:mercaderia 0/1000'],
  ])('el sobrante con destino %s', (destinoDelSobrante, haber) => {
    expect(lineas(ajuste({ causa: 'sobrante', destinoDelSobrante }))[1]).toBe(haber);
  });

  it('el error de registro abona el destino original según el ejercicio del documento corregido', () => {
    const destinoOriginal = { documentoId: 'o', clase: 'salida_por_consumo', destino: 'gasto', conceptoDeGastoId: 'k' };
    const plan = ajuste({ causa: 'error_de_registro', destinoOriginal });

    expect(lineas(plan)).toEqual(['inventario:mercaderia 1000/0', 'gasto_por_concepto:k 0/1000']);
    expect(partidaDe(plan).segunElOrigen?.origen.documentoId).toBe('o');
  });

  it('la merma normal va a su cuenta, sin mirar el acta, y su corrección vuelve a ella', () => {
    for (const conSoporte of [false, true]) {
      expect(lineas(ajuste({ causa: 'merma_normal', conSoporte }))).toEqual([
        'merma_normal: 1000/0',
        'inventario:mercaderia 0/1000',
      ]);
    }
    const destinoOriginal = { documentoId: 'o', clase: 'ajuste', causa: 'merma_normal', conSoporte: false };
    const corregida = ajuste({ causa: 'error_de_registro', destinoOriginal });
    expect(lineas(corregida)).toEqual(['inventario:mercaderia 1000/0', 'merma_normal: 0/1000']);
  });

  it('dos documentos corregidos van en partidas separadas', () => {
    const original = (documentoId: string) => ({ documentoId, clase: 'ajuste', conSoporte: true });
    const plan = ajuste(
      { causa: 'error_de_registro', destinoOriginal: original('o') },
      { causa: 'error_de_registro', destinoOriginal: original('p') },
    );

    expect(plan.tipo === 'partidas' && plan.partidas).toHaveLength(2);
  });

  it('el deterioro y su reversión usan la estimación con el origen del deterioro', () => {
    const datos = { deterioroId: 't', montoCentavos: 200 };

    expect(lineas(planDe('deterioro_registrado', datos))).toEqual([
      'deterioro_de_inventarios: 200/0',
      'estimacion_de_deterioro_de_inventarios: 0/200',
    ]);
    expect(lineas(planDe('deterioro_revertido', datos))[0]).toBe('deterioro_de_inventarios: 0/200');
    expect(planDe('deterioro_anulado', datos)).toMatchObject({
      cancelacion: { origen: { modulo: 'inventarios.deterioros', documentoId: 't' } },
    });
  });

  it('el saldo inicial corregido deshace el renglón anterior', () => {
    const datos = { movimientoId: 'n', movimientoAnteriorId: 'v', tipoDeInventario: 'mercaderia', costoCentavos: 9 };

    expect(planDe('saldo_inicial_corregido', datos, 1)).toMatchObject({
      tipo: 'correccion',
      cancelacion: { origen: { documentoId: 'v' } },
      partida: { origen: { documentoId: 'n' } },
    });
  });

  it('anular un documento cancela lo suyo sin veto, aunque lo haya ordenado otro módulo', () => {
    expect(planDe('documento_anulado', { moduloDeOrigen: 'cultivos' })).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { cancelacion: { forma: 'cancelar', sinVeto: true } },
    });
  });
});
