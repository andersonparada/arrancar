import { describe, expect, it } from 'vitest';
import { RegistroModulos } from '../core/modulos-sistema/registro-modulos.js';
import { configuracionDeInventarios } from './configuracion.js';
import { ETIQUETAS_DE_INVENTARIOS } from './etiquetas-de-configuracion.js';
import { moduloInventarios } from './modulo.js';

const PREDETERMINADOS: Record<string, boolean | number | string> = {
  'inventarios.costeo.metodo_inicial': 'promedio_ponderado',
  'inventarios.traslados.con_transito': false,
  'inventarios.ajustes.requiere_aprobacion': true,
  'inventarios.ajustes.aprobar_lo_propio': false,
  'inventarios.ajustes.destino_del_sobrante': 'otros_ingresos',
  'inventarios.entradas_por_facturar.liga_otra_persona': false,
  'inventarios.mermas.porcentaje_que_avisa': 10,
  'inventarios.conteos.bloquear_bodega': true,
  'inventarios.vencimientos.dias_de_aviso': 30,
  'inventarios.salidas.exigir_uso_de_la_obra': true,
  'inventarios.salidas.avisar_entradas_sin_documento': true,
  'inventarios.codigos.prefijo': 'ART-',
  'inventarios.recepciones.avisar_nota_sin_marca': true,
  'inventarios.recepciones.causa_al_descartar_compra_anterior': 'saldos_iniciales',
  'inventarios.recepciones.causa_del_resto': 'ninguna',
  'inventarios.recepciones.meses_para_preguntar_saldo_inicial': 3,
};

const definicion = (clave: string) => configuracionDeInventarios.find((c) => c.clave === clave)!;

describe('configuración de inventarios (§10.4)', () => {
  it('declara las quince variables del diseño con sus valores por omisión', () => {
    const declaradas = Object.fromEntries(configuracionDeInventarios.map((c) => [c.clave, c.predeterminado]));

    expect(declaradas).toEqual(PREDETERMINADOS);
  });

  it('solo las de la bandeja «Por recibir» van en el nivel cuenta', () => {
    expect(definicion('inventarios.recepciones.avisar_nota_sin_marca').niveles).toEqual(['cuenta', 'empresa']);
    expect(definicion('inventarios.costeo.metodo_inicial').niveles).toEqual(['empresa', 'instalacion']);
    expect(definicion('inventarios.vencimientos.dias_de_aviso').niveles).toEqual(['empresa', 'instalacion']);
    expect(definicion('inventarios.traslados.con_transito').niveles).toEqual(['empresa']);
    const deCuenta = configuracionDeInventarios.filter((variable) => variable.niveles.includes('cuenta'));
    expect(deCuenta.map((variable) => variable.clave)).toEqual([
      'inventarios.recepciones.avisar_nota_sin_marca',
      'inventarios.recepciones.causa_al_descartar_compra_anterior',
      'inventarios.recepciones.causa_del_resto',
      'inventarios.recepciones.meses_para_preguntar_saldo_inicial',
    ]);
  });

  it('solo el prefijo del código, la exigencia del uso de la obra y la causa propuesta del descarte llegan al formulario del cliente', () => {
    const publicas = configuracionDeInventarios.filter((c) => c.publica).map((c) => c.clave);

    expect(publicas.sort()).toEqual([
      'inventarios.codigos.prefijo',
      'inventarios.recepciones.causa_al_descartar_compra_anterior',
      'inventarios.recepciones.causa_del_resto',
      'inventarios.salidas.exigir_uso_de_la_obra',
    ]);
  });

  it('son auditadas y solo de la empresa la aprobación de ajustes (AUD-1), el sobrante y el conteo (SOP-1b)', () => {
    const auditadas = configuracionDeInventarios.filter((c) => c.auditada);

    expect(auditadas.map((c) => c.clave)).toEqual([
      'inventarios.ajustes.requiere_aprobacion',
      'inventarios.ajustes.aprobar_lo_propio',
      'inventarios.ajustes.destino_del_sobrante',
      'inventarios.entradas_por_facturar.liga_otra_persona',
      'inventarios.mermas.porcentaje_que_avisa',
      'inventarios.conteos.bloquear_bodega',
    ]);
    // Solo el umbral del aviso de merma se puede fijar también para toda la instalación.
    const deInstalacion = auditadas.filter((variable) => variable.niveles.includes('instalacion'));
    expect(deInstalacion.map((c) => c.clave)).toEqual(['inventarios.mermas.porcentaje_que_avisa']);
    expect(auditadas.every((c) => !c.niveles.includes('cuenta'))).toBe(true);
  });

  it('valida los valores de cada variable', () => {
    expect(definicion('inventarios.costeo.metodo_inicial').esquema.safeParse('ueps').success).toBe(false);
    expect(definicion('inventarios.costeo.metodo_inicial').esquema.safeParse('peps').success).toBe(true);
    expect(definicion('inventarios.vencimientos.dias_de_aviso').esquema.safeParse(0).success).toBe(false);
    expect(definicion('inventarios.codigos.prefijo').esquema.safeParse('x'.repeat(11)).success).toBe(false);
  });

  it('la causa propuesta admite tres opciones con nombre y el plazo, de 0 a 24 meses enteros', () => {
    const causa = 'inventarios.recepciones.causa_al_descartar_compra_anterior';
    const plazo = definicion('inventarios.recepciones.meses_para_preguntar_saldo_inicial').esquema;

    expect(Object.keys(ETIQUETAS_DE_INVENTARIOS[causa]!)).toEqual(['saldos_iniciales', 'gasto', 'ninguna']);
    for (const opcion of Object.keys(ETIQUETAS_DE_INVENTARIOS[causa]!))
      expect(definicion(causa).esquema.safeParse(opcion).success).toBe(true);
    expect([-1, 25, 1.5].map((meses) => plazo.safeParse(meses).success)).toEqual([false, false, false]);
    expect([0, 24].map((meses) => plazo.safeParse(meses).success)).toEqual([true, true]);
  });

  it('el valor por omisión de cada una pasa su esquema', () => {
    for (const variable of configuracionDeInventarios)
      expect(variable.esquema.safeParse(variable.predeterminado).success).toBe(true);
  });

  it('el módulo ya no depende del libro de compras (solo usa sus tablas) y el registro encuentra sus variables por clave', () => {
    const registro = new RegistroModulos([
      moduloInventarios,
      { clave: 'libro-de-compras', nombre: 'L', descripcion: '', permisos: [] },
      // «Me llegó» lleva llave hacia el proveedor: usa sus tablas.
      { clave: 'terceros', nombre: 'T', descripcion: '', permisos: [] },
      // Los que piden sus permisos y variables: el registro exige que existan.
      { clave: 'activos-fijos', nombre: 'A', descripcion: '', permisos: [] },
      { clave: 'contabilidad', nombre: 'C', descripcion: '', permisos: [] },
    ]);

    expect(moduloInventarios.dependeDe).toEqual([]);
    expect(moduloInventarios.usaTablasDe).toEqual(['libro-de-compras', 'terceros']);
    const conTodos = ['inventarios', 'libro-de-compras', 'activos-fijos', 'contabilidad'];
    expect(registro.configuracionesDe(conTodos)).toHaveLength(16);
    // Siete solo sirven con otro módulo y sin él no se ofrecen.
    expect(registro.configuracionesDe(['inventarios'])).toHaveLength(9);
    expect(registro.definicionConfiguracion('inventarios.codigos.prefijo')?.predeterminado).toBe('ART-');
  });
});
