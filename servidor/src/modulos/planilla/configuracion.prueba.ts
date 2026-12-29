import { describe, expect, it } from 'vitest';
import { configuracionDePlanilla } from './configuracion.js';

const definicion = (clave: string) => {
  const encontrada = configuracionDePlanilla.find((c) => c.clave === clave);
  if (encontrada === undefined) throw new Error(`No hay ${clave}`);
  return encontrada;
};

/** Política contable de cada empresa: Soporte no la cambia ni hacia atrás (§34, 2026-12-16, punto 3). */
const SOLO_EMPRESA = new Set([
  'planilla.contabilidad.registrar_provisiones',
  'planilla.calculo.dias_por_mes',
  'planilla.pagos.permitir_cobro_al_custodio',
  // Cambia lo que se le paga a la persona y la ley no lo manda: lo decide cada empresa (SEP-1).
  'planilla.septimo.falta_injustificada',
]);

/** El complemento al mínimo, el piso del jornal y el permiso con goce del séptimo se deciden por cuenta y por empresa (PL-DIA, 2026-12-23). */
const POR_CUENTA = new Set([
  'planilla.asueto.reparto_de_la_tarde',
  'planilla.minimo.complemento',
  'planilla.minimo.piso_del_jornal',
  'planilla.septimo.permiso_con_goce_acredita',
]);

const SOLO_INSTALACION = new Set([
  'planilla.antiguedad.dias_de_hueco_minimo',
  'planilla.embargos.bases_permitidas',
  'planilla.embargos.combinaciones_permitidas',
]);

function nivelesEsperados(clave: string): string[] {
  if (SOLO_INSTALACION.has(clave)) return ['instalacion'];
  if (SOLO_EMPRESA.has(clave)) return ['empresa'];
  return POR_CUENTA.has(clave) ? ['cuenta', 'empresa'] : ['empresa', 'instalacion'];
}

describe('configuración de Planilla', () => {
  it('declara los ajustes del motor de cálculo, solo con niveles empresa e instalación', () => {
    const claves = configuracionDePlanilla.map(({ clave }) => clave);

    expect(claves).toEqual(
      expect.arrayContaining([
        'planilla.calculo.dias_por_mes',
        'planilla.provisiones.indemnizacion',
        'planilla.contingencia.cuotas_omitidas',
        'planilla.septimo.dias_de_la_semana',
        'planilla.bonificacion.jornada_parcial',
        'planilla.sin_dpi.dias_por_anio',
        'planilla.relaciones.dias_sin_actividad',
        'planilla.antiguedad.dias_de_hueco_que_no_cortan',
        'planilla.antiguedad.dias_de_hueco_minimo',
        'planilla.finiquito.habilitado',
        'planilla.finiquito.prestaciones',
        'planilla.finiquito.base_de_aguinaldo_y_bono14',
        'planilla.finiquito.periodo_anterior',
        'planilla.finiquito.divisor_anual',
        'planilla.finiquito.dias_para_pagar',
        'planilla.prestaciones.tolerar_ultimo_mes_del_periodo',
        'planilla.vacaciones.empresa_agricola_art_134',
        'planilla.vacaciones.goce_partido',
        'planilla.vacaciones.diario_tras_aumento',
        'planilla.provisiones.indemnizacion_en_contratos_a_plazo',
        'planilla.contabilidad.detalle_de_sueldos_por_pagar',
        'planilla.contabilidad.registrar_provisiones',
        'planilla.contabilidad.ventaja_economica',
        'planilla.contabilidad.especie_con_iva',
        'planilla.contabilidad.liberacion_en_produccion',
        'planilla.contabilidad.sobrante_de_provision',
        'planilla.contabilidad.separar_no_deducibles',
        'planilla.embargos.base',
        'planilla.embargos.combinacion',
        'planilla.cuadrillas.jornadas_sin_repartir_al_aprobar',
        'planilla.cuadrillas.mixto_con_tareas',
        'planilla.cuadrillas.altas_con_jornadas_anteriores',
        'planilla.cuadrillas.dias_para_avisar_jornada_antigua',
      ]),
    );
    for (const { clave, niveles } of configuracionDePlanilla) {
      // Los topes de la instalación (hueco de la antigüedad, bases y combinaciones de embargo permitidas) no se bajan en la empresa (§23.7).
      expect(niveles, clave).toEqual(nivelesEsperados(clave));
    }
  });

  it('cada predeterminado cumple su propio esquema', () => {
    for (const { clave, esquema, predeterminado } of configuracionDePlanilla) {
      expect(esquema.safeParse(predeterminado).success, clave).toBe(true);
    }
  });

  it('la ayuda de la contingencia dice que «posible» no reduce lo que se debe', () => {
    expect(definicion('planilla.contingencia.naturaleza_de_avisos').descripcion).toContain(
      'no quita ni reduce lo que se debe a los trabajadores',
    );
  });

  it('lo que cambia un cálculo legal o apaga un control es auditado', () => {
    for (const clave of [
      'planilla.calculo.dias_por_mes',
      'planilla.pagos.permitir_cobro_al_custodio',
      'planilla.provisiones.indemnizacion',
      'planilla.contingencia.cuotas_omitidas',
      'planilla.septimo.dias_de_la_semana',
      'planilla.septimo.permiso_con_goce_acredita',
      'planilla.septimo.falta_injustificada',
      'planilla.bonificacion.jornada_parcial',
      'planilla.sin_dpi.dias_por_anio',
      'planilla.provisiones.indemnizacion_en_contratos_a_plazo',
      'planilla.contabilidad.detalle_de_sueldos_por_pagar',
      'planilla.contabilidad.registrar_provisiones',
      'planilla.contabilidad.sobrante_de_provision',
      'planilla.contabilidad.ventaja_economica',
      'planilla.contabilidad.liberacion_en_produccion',
      'planilla.contabilidad.separar_no_deducibles',
      'planilla.contabilidad.especie_con_iva',
    ]) {
      expect(definicion(clave).auditada, clave).toBe(true);
    }
  });

  it('el séptimo solo admite 5 o 6 días y el mes comercial, 30 o los reales', () => {
    expect(definicion('planilla.septimo.dias_de_la_semana').esquema.safeParse(7).success).toBe(false);
    expect(definicion('planilla.septimo.dias_de_la_semana').esquema.safeParse(5).success).toBe(true);
    expect(definicion('planilla.calculo.dias_por_mes').esquema.safeParse(31).success).toBe(false);
    expect(definicion('planilla.calculo.dias_por_mes').esquema.safeParse('reales').success).toBe(true);
  });

  it('el séptimo con falta se rebaja en proporción por omisión y solo admite además que se pierda', () => {
    const variable = definicion('planilla.septimo.falta_injustificada');

    expect(variable.predeterminado).toBe('proporcional');
    expect(variable.esquema.safeParse('se_pierde').success).toBe(true);
    expect(variable.esquema.safeParse('cero').success).toBe(false);
  });

  it('los días sin actividad van de 7 a 365 (30 por omisión) y el hueco de la antigüedad no se evalúa mientras sea nulo', () => {
    const sinActividad = definicion('planilla.relaciones.dias_sin_actividad');
    expect(sinActividad.predeterminado).toBe(30);
    expect([6, 7, 365, 366].map((dias) => sinActividad.esquema.safeParse(dias).success)).toEqual([
      false,
      true,
      true,
      false,
    ]);
    for (const clave of [
      'planilla.antiguedad.dias_de_hueco_que_no_cortan',
      'planilla.antiguedad.dias_de_hueco_minimo',
    ]) {
      expect(definicion(clave).predeterminado, clave).toBeNull();
      expect(definicion(clave).esquema.safeParse(15).success, clave).toBe(true);
      expect(definicion(clave).esquema.safeParse(-1).success, clave).toBe(false);
      expect(definicion(clave).auditada, clave).toBe(true);
    }
  });

  it('el mes del ISR retenido es el de la fecha de pago por omisión y su cambio es auditado', () => {
    const mes = definicion('planilla.isr.mes_de_retencion');
    expect(mes.predeterminado).toBe('pago');
    expect(mes.auditada).toBe(true);
    expect(['pago', 'devengo', 'otro'].map((valor) => mes.esquema.safeParse(valor).success)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('la carga inicial no muestra dinero ni parte la contabilidad por persona sin que nadie lo pida, y los cambios dejan motivo', () => {
    const montos = definicion('planilla.carga_inicial.montos_en_revision');
    const detalle = definicion('planilla.contabilidad.detalle_de_provisiones');
    const tope = definicion('planilla.carga_inicial.tope_de_dias_de_vacaciones');

    expect([montos.predeterminado, detalle.predeterminado, tope.predeterminado]).toEqual([
      'ninguno',
      'por_trabajador',
      30,
    ]);
    expect([montos.auditada, detalle.auditada]).toEqual([true, true]);
    expect(montos.esquema.safeParse('por_persona').success).toBe(false);
    expect(detalle.esquema.safeParse('por_rol').success).toBe(true);
    expect(tope.esquema.safeParse(0).success).toBe(false);
  });

  it('la indemnización en toda terminación es de empresa, auditada y apagada; registrar provisiones guarda su vigencia', () => {
    const indemniza = definicion('planilla.provisiones.indemnizacion_en_toda_terminacion');
    const registrar = definicion('planilla.contabilidad.registrar_provisiones');

    expect([indemniza.predeterminado, indemniza.auditada, indemniza.niveles]).toEqual([
      false,
      true,
      expect.arrayContaining(['empresa']),
    ]);
    expect(registrar.alCambiar).toEqual(expect.any(Function));
    expect(registrar.descripcion).toContain('mes siguiente');
  });

  it('los embargos y los anticipos parten de lo acordado en §31.3', () => {
    const por = (clave: string) => configuracionDePlanilla.find((c) => c.clave === clave);

    // L-3 (P-29): `excluyentes` se conserva en el código, pero la instalación solo permite `adicional`.
    expect(por('planilla.embargos.combinacion')?.predeterminado).toBe('adicional');
    expect(por('planilla.embargos.combinaciones_permitidas')?.predeterminado).toEqual(['adicional']);
    expect(por('planilla.embargos.rotulo_en_boleta')).toMatchObject({ predeterminado: 'generico', auditada: true });
    expect(por('planilla.anticipos.separacion_de_funciones')).toMatchObject({
      predeterminado: 'avisar',
      auditada: true,
    });
  });

  it('las elecciones de las cuadrillas traen su predeterminado y la de aprobar se audita', () => {
    expect(definicion('planilla.cuadrillas.jornadas_sin_repartir_al_aprobar')).toMatchObject({
      predeterminado: 'bloquear',
      auditada: true,
      // La pantalla de la cuadrilla y la de aprobar lo dicen según lo elegido.
      publica: true,
    });
    expect(definicion('planilla.cuadrillas.encargado_obligatorio').predeterminado).toBe(false);
    expect(definicion('planilla.cuadrillas.mixto_con_tareas').predeterminado).toBe('tarea');
    expect(definicion('planilla.cuadrillas.altas_con_jornadas_anteriores').predeterminado).toBe('avisar');
    const antigua = definicion('planilla.cuadrillas.dias_para_avisar_jornada_antigua');
    expect(antigua.predeterminado).toBe(15);
    expect(antigua.esquema.safeParse(null).success).toBe(true);
  });
});
