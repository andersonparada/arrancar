/** GOCE-1a: en los días de un goce no se anota trabajo en «El día de la cuadrilla». */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as dias from './planilla-dias.soporte.js';

const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'Goce en la cuadrilla', 'propietariogocedia');
}, 120_000);

/** El goce «con su sueldo» pide planilla aprobada: aquí se siembra como dueño de la base, que también pasa el disparador. */
const sembrarGoce = (trabajadorId: string) =>
  comoPropietario(
    `insert into planilla.novedades (empresa_id, trabajador_id, localidad_id, grupo_de_pago_id, fecha, clase,
        motivo_de_ausencia, cantidad, dias_habiles, pago_de_vacaciones)
     values ($1, $2, $3, $4, '2026-03-02', 'ausencia', 'vacaciones', 3, 3, 'con_su_sueldo')`,
    [de.cuenta.empresaId, trabajadorId, de.escenario.localidadId, de.escenario.grupoDePagoId],
  );

describe('la cuadrilla y las vacaciones', () => {
  it('quien está de vacaciones no se guarda como presente', async () => {
    const persona = de.gente[1]!;
    await sembrarGoce(persona);
    const cuerpo = dias.cuerpoDelDia(de.escenario, {
      cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
      fecha: '2026-03-03',
      personas: [dias.presente(persona)],
      tarjetas: [dias.tarjeta(de.formas.porDia, [persona])],
    });

    const guardado = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);

    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(guardado.cuerpo)).toContain('vacaciones');
  });
});
