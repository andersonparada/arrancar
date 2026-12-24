import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import * as de5 from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';

/** PL-DIA-6a: anotar o corregir un día de quien ya tiene el finiquito aprobado se guarda y avisa. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const FIN = '2026-03-06';
const APROBAR = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día tras el finiquito', 'propietariodiatrasfiniquito');
  const aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Liquidaciones',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  const persona = de.gente[1]!;
  await de.cuenta.propietario.post(`/api/planilla/trabajadores/${persona}/terminar`, {
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  const aprobada = async (planillaId: string) => {
    const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    const aprobacion = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, APROBAR);
    expect(aprobacion.estado, JSON.stringify(aprobacion.cuerpo)).toBe(200);
  };
  const ordinaria = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0);
  const novedades = ['2026-03-02', '2026-03-03'].map((fecha) =>
    novedadDeDias({ ...de.escenario, trabajadorId: persona }, fecha),
  );
  await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/novedades`, { novedades });
  await aprobada(ordinaria.id);
  const finiquito = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: de.escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  await aprobada(finiquito.cuerpo.id as string);
}, 180_000);

describe('quien ya tiene el finiquito aprobado', () => {
  it('avisa al anotar y al corregir, sin rechazar', async () => {
    const [liquidado, otro] = [de.gente[1]!, de.gente[2]!];
    const cuerpo = dias.cuerpoDelDia(de.escenario, {
      cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
      fecha: '2026-03-05',
      personas: [dias.presente(liquidado), dias.presente(otro)],
    });
    const anotado = await de5.guardado(de.cuenta.propietario, cuerpo);
    const personas = [dias.presente(liquidado, { medioDia: true }), dias.presente(otro)];

    const corregido = await de5.corregir(de.cuenta.propietario, anotado.diaId, {
      ...de5.correccion(cuerpo, { personas }),
      motivo: 'Se fue a mediodía ese día',
    });

    const codigos = (avisos: { codigo: string }[]) => avisos.filter((a) => a.codigo === 'finiquito_aprobado');
    expect(codigos(anotado.avisos)).toHaveLength(1);
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(codigos(corregido.cuerpo.avisos)).toHaveLength(1);
  });
});
