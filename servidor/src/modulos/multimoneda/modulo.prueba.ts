import { describe, expect, it } from 'vitest';
import { RegistroModulos } from '../core/modulos-sistema/registro-modulos.js';
import { definicionesModulos } from '../indice.js';
import { configuracionDeMultimoneda } from './configuracion.js';
import { moduloMultimoneda } from './modulo.js';

describe('módulo de Multimoneda', () => {
  it('no depende de otros módulos y el registro de módulos lo acepta', () => {
    expect(moduloMultimoneda.dependeDe).toEqual([]);
    expect(() => new RegistroModulos(definicionesModulos)).not.toThrow();
  });

  it('declara un permiso por acción de cada reporte, sin gestionar', () => {
    expect(moduloMultimoneda.permisos.map((permiso) => permiso.clave)).toEqual([
      'multimoneda.tipos-de-cambio.ver',
      'multimoneda.tipos-de-cambio.exportar',
      'multimoneda.diferencial.ver',
      'multimoneda.diferencial.exportar',
    ]);
  });

  it('declara el método del diferencial en los niveles instalación y empresa, acumulativo por omisión', () => {
    const [metodo, aviso, ...otras] = configuracionDeMultimoneda;

    expect(otras).toEqual([]);
    expect(aviso).toMatchObject({
      clave: 'multimoneda.saldos_iniciales.avisar_corte_a_mitad_de_mes',
      predeterminado: true,
      niveles: ['instalacion', 'empresa'],
    });
    expect(metodo).toMatchObject({
      clave: 'multimoneda.diferencial.metodo',
      predeterminado: 'acumulativo',
      niveles: ['instalacion', 'empresa'],
      publica: true,
    });
    expect(metodo!.esquema.safeParse('reversion').success).toBe(true);
    expect(metodo!.esquema.safeParse('otro').success).toBe(false);
  });
});
