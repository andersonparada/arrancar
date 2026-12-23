import { describe, expect, it } from 'vitest';
import { RegistroModulos } from '../core/modulos-sistema/registro-modulos.js';
import { configuracionDeInventarios } from './configuracion.js';
import { moduloInventarios } from './modulo.js';

const PREDETERMINADOS: Record<string, boolean | number | string> = {
  'inventarios.costeo.metodo_inicial': 'promedio_ponderado',
  'inventarios.traslados.con_transito': false,
  'inventarios.ajustes.requiere_aprobacion': true,
  'inventarios.ajustes.aprobar_lo_propio': false,
  'inventarios.ajustes.destino_del_sobrante': 'otros_ingresos',
  'inventarios.conteos.bloquear_bodega': true,
  'inventarios.vencimientos.dias_de_aviso': 30,
  'inventarios.salidas.exigir_uso_de_la_obra': true,
  'inventarios.salidas.avisar_entradas_sin_documento': true,
  'inventarios.codigos.prefijo': 'ART-',
  'inventarios.recepciones.avisar_nota_sin_marca': true,
};

const definicion = (clave: string) => configuracionDeInventarios.find((c) => c.clave === clave)!;

describe('configuración de inventarios (§10.4)', () => {
  it('declara las once variables del diseño con sus valores por omisión', () => {
    const declaradas = Object.fromEntries(configuracionDeInventarios.map((c) => [c.clave, c.predeterminado]));

    expect(declaradas).toEqual(PREDETERMINADOS);
  });

  it('solo el aviso de la nota sin marca va en el nivel cuenta', () => {
    expect(definicion('inventarios.recepciones.avisar_nota_sin_marca').niveles).toEqual(['cuenta', 'empresa']);
    expect(definicion('inventarios.costeo.metodo_inicial').niveles).toEqual(['empresa', 'instalacion']);
    expect(definicion('inventarios.vencimientos.dias_de_aviso').niveles).toEqual(['empresa', 'instalacion']);
    expect(definicion('inventarios.traslados.con_transito').niveles).toEqual(['empresa']);
    const deCuenta = configuracionDeInventarios.filter((variable) => variable.niveles.includes('cuenta'));
    expect(deCuenta.map((variable) => variable.clave)).toEqual(['inventarios.recepciones.avisar_nota_sin_marca']);
  });

  it('solo el prefijo del código y la exigencia del uso de la obra llegan al formulario del cliente', () => {
    const publicas = configuracionDeInventarios.filter((c) => c.publica).map((c) => c.clave);

    expect(publicas.sort()).toEqual(['inventarios.codigos.prefijo', 'inventarios.salidas.exigir_uso_de_la_obra']);
  });

  it('la aprobación de ajustes es auditada y solo de la empresa (AUD-1)', () => {
    const auditadas = configuracionDeInventarios.filter((c) => c.auditada);

    expect(auditadas.map((c) => c.clave)).toEqual([
      'inventarios.ajustes.requiere_aprobacion',
      'inventarios.ajustes.aprobar_lo_propio',
    ]);
    expect(auditadas.map((c) => c.niveles)).toEqual([['empresa'], ['empresa']]);
  });

  it('valida los valores de cada variable', () => {
    expect(definicion('inventarios.costeo.metodo_inicial').esquema.safeParse('ueps').success).toBe(false);
    expect(definicion('inventarios.costeo.metodo_inicial').esquema.safeParse('peps').success).toBe(true);
    expect(definicion('inventarios.vencimientos.dias_de_aviso').esquema.safeParse(0).success).toBe(false);
    expect(definicion('inventarios.codigos.prefijo').esquema.safeParse('x'.repeat(11)).success).toBe(false);
  });

  it('el valor por omisión de cada una pasa su esquema', () => {
    for (const variable of configuracionDeInventarios)
      expect(variable.esquema.safeParse(variable.predeterminado).success).toBe(true);
  });

  it('el módulo ya no depende del libro de compras (solo usa sus tablas) y el registro encuentra sus variables por clave', () => {
    const registro = new RegistroModulos([
      moduloInventarios,
      { clave: 'libro-de-compras', nombre: 'L', descripcion: '', permisos: [] },
    ]);

    expect(moduloInventarios.dependeDe).toEqual([]);
    expect(moduloInventarios.usaTablasDe).toEqual(['libro-de-compras']);
    expect(registro.configuracionesDe(['inventarios'])).toHaveLength(11);
    expect(registro.definicionConfiguracion('inventarios.codigos.prefijo')?.predeterminado).toBe('ART-');
  });
});
