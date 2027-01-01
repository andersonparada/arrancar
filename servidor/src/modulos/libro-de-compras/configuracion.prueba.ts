import { describe, expect, it } from 'vitest';
import { RegistroModulos } from '../core/modulos-sistema/registro-modulos.js';
import { configuracionDelLibroDeCompras } from './configuracion.js';
import { moduloLibroDeCompras } from './modulo.js';

const PREDETERMINADOS: Record<string, number | boolean | string> = {
  'libro-de-compras.iva.tasa': 12,
  'libro-de-compras.iva.tasa_de_pequeno_contribuyente': 5,
  'libro-de-compras.retenciones_iva.exportador_agropecuario': 65,
  'libro-de-compras.retenciones_iva.exportador': 15,
  'libro-de-compras.retenciones_iva.contribuyente_especial': 15,
  'libro-de-compras.retenciones_iva.otro_agente': 15,
  'libro-de-compras.retenciones_iva.sector_publico': 25,
  'libro-de-compras.retenciones_iva.minimo': 2500,
  'libro-de-compras.retenciones_iva.minimo_sector_publico': 30000,
  'libro-de-compras.retenciones_iva.pequeno_contribuyente': 5,
  'libro-de-compras.retenciones_iva.umbral_pequeno_contribuyente': 2500,
  'libro-de-compras.retenciones_isr.tasa_primer_tramo': 5,
  'libro-de-compras.retenciones_isr.limite_primer_tramo': 30000,
  'libro-de-compras.retenciones_isr.tasa_excedente': 7,
  'libro-de-compras.retenciones_isr.factura_especial': 5,
  'libro-de-compras.retenciones_isr.minimo': 2500,
  'libro-de-compras.retenciones_isr.incluye_idp': true,
  'libro-de-compras.plazos.dias_habiles_entero_iva': 15,
  'libro-de-compras.plazos.dias_habiles_entero_isr': 10,
  'libro-de-compras.periodos.control_de_declarados': false,
  'libro-de-compras.bancarizacion.umbral': 30000,
  'libro-de-compras.regimenes.fecha_de_derogacion': '2025-07-09',
  'libro-de-compras.dte.encabezados_adicionales': '{}',
  'libro-de-compras.compras_pagadas.al_cerrar_el_anio': 'impide',
  'libro-de-compras.compras_pagadas.activas': false,
};

describe('configuración del libro de compras (§8)', () => {
  it('declara las 17 variables de la sección 8, la tasa del pequeño contribuyente, la del IDP en la base del ISR, el bloqueo de períodos declarados, la fecha de derogación y «Compras ya pagadas», con sus valores por omisión', () => {
    const declaradas = Object.fromEntries(configuracionDelLibroDeCompras.map((c) => [c.clave, c.predeterminado]));
    expect(declaradas).toEqual(PREDETERMINADOS);
  });

  it('son de instalación (el IDP del ISR también de empresa; el bloqueo de períodos solo de empresa), no públicas salvo el bloqueo y las de «Compras ya pagadas», y su omisión pasa su esquema', () => {
    const niveles: Record<string, string[]> = {
      'libro-de-compras.retenciones_isr.incluye_idp': ['instalacion', 'empresa'],
      'libro-de-compras.periodos.control_de_declarados': ['empresa'],
      'libro-de-compras.compras_pagadas.activas': ['empresa'],
      'libro-de-compras.compras_pagadas.al_cerrar_el_anio': ['empresa'],
    };
    const publicas = [
      'libro-de-compras.periodos.control_de_declarados',
      'libro-de-compras.compras_pagadas.al_cerrar_el_anio',
      'libro-de-compras.compras_pagadas.activas',
    ];
    for (const definicion of configuracionDelLibroDeCompras) {
      expect(definicion.niveles).toEqual(niveles[definicion.clave] ?? ['instalacion']);
      expect(definicion.publica ?? false).toBe(publicas.includes(definicion.clave));
      expect(definicion.esquema.safeParse(definicion.predeterminado).success).toBe(true);
    }
  });

  it('el bloqueo de períodos declarados (AUD-1) y el IDP en el ISR (SOP-1b) son auditados', () => {
    const auditadas = configuracionDelLibroDeCompras.filter((c) => c.auditada).map((c) => c.clave);

    expect(auditadas).toEqual([
      'libro-de-compras.retenciones_isr.incluye_idp',
      'libro-de-compras.periodos.control_de_declarados',
      'libro-de-compras.compras_pagadas.al_cerrar_el_anio',
      'libro-de-compras.compras_pagadas.activas',
    ]);
  });

  it('el módulo las registra y el registro las encuentra por clave', () => {
    const destinos = ['cuentas-por-pagar', 'caja-chica', 'cuentas-por-liquidar', 'bancos', 'contabilidad'];
    const registro = new RegistroModulos([
      moduloLibroDeCompras,
      ...destinos.map((clave) => ({ clave, nombre: clave, descripcion: '', permisos: [] })),
      { clave: 'terceros', nombre: 'T', descripcion: '', permisos: [] },
      {
        clave: 'empresas',
        nombre: 'E',
        descripcion: '',
        esencial: true,
        permisos: [
          { clave: 'empresas.ver', descripcion: '' },
          { clave: 'empresas.editar', descripcion: '' },
        ],
      },
    ]);
    expect(registro.configuracionesDe(['libro-de-compras', 'caja-chica'])).toHaveLength(24);
    // Sin un destino de pago, el umbral de bancarización no lo usa nadie.
    expect(registro.configuracionesDe(['libro-de-compras'])).toHaveLength(23);
    expect(registro.definicionConfiguracion('libro-de-compras.iva.tasa')?.predeterminado).toBe(12);
  });

  it('los porcentajes aceptan centésimas y rechazan lo que pasa de 100 o tiene más decimales', () => {
    const tasa = configuracionDelLibroDeCompras.find((c) => c.clave === 'libro-de-compras.iva.tasa');
    expect([12.5, 0.07, 100, 0].map((v) => tasa?.esquema.safeParse(v).success)).toEqual([true, true, true, true]);
    expect([100.01, -1, 0.005].map((v) => tasa?.esquema.safeParse(v).success)).toEqual([false, false, false]);
  });

  it('el umbral de bancarización (compartido por los módulos que pagan) es de Q30,000, de instalación y positivo a centavos', () => {
    const umbral = configuracionDelLibroDeCompras.find((c) => c.clave === 'libro-de-compras.bancarizacion.umbral');

    expect(umbral?.predeterminado).toBe(30000);
    expect(umbral?.niveles).toEqual(['instalacion']);
    expect([30000, 25000.5].map((v) => umbral?.esquema.safeParse(v).success)).toEqual([true, true]);
    expect([0, -1, 10.005].map((v) => umbral?.esquema.safeParse(v).success)).toEqual([false, false, false]);
  });

  it('los plazos son días enteros positivos', () => {
    const plazo = configuracionDelLibroDeCompras.find(
      (c) => c.clave === 'libro-de-compras.plazos.dias_habiles_entero_iva',
    );
    expect([plazo?.esquema.safeParse(0).success, plazo?.esquema.safeParse(2.5).success]).toEqual([false, false]);
  });

  it('la fecha de derogación es una fecha aaaa-mm-dd que existe', () => {
    const fecha = configuracionDelLibroDeCompras.find(
      (c) => c.clave === 'libro-de-compras.regimenes.fecha_de_derogacion',
    );
    expect(['2025-07-09', '2026-02-28'].map((v) => fecha?.esquema.safeParse(v).success)).toEqual([true, true]);
    expect(['2025-02-30', '09/07/2025', '2025-7-9', 20250709].map((v) => fecha?.esquema.safeParse(v).success)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});
