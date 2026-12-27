import { describe, expect, it } from 'vitest';
import type { RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { PadresDeOtraEspecie } from '../../../dominio/cruces.js';
import { EspecieSinReproduccion } from '../../../dominio/errores-de-reproduccion.js';
import { EspecieNoHabilitada } from '../../../dominio/habilitacion-de-especies.js';
import type { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import type { SolicitudDeAltaDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { escenario, operador, parto, servicio } from '../../../pruebas/escenario-de-reproduccion.js';

type Cambios = Partial<SolicitudDeAltaDeAnimal>;

const cria = (sexo: 'hembra' | 'macho', arete: string) => ({ sexo, arete, nombre: null, pesoAlNacerKg: null });

async function finca(habilitadas: string[]) {
  const e = await escenario();
  const { configuracion, reloj } = e.dependencias;
  (configuracion as ConfiguracionDeGanaderiaFija).habilitadas = habilitadas as never;
  (reloj as RelojFijo).fecha = '2027-12-01';
  const alta = async (arete: string, cambios: Cambios) =>
    (await e.alta.ejecutar(operador, altaDePrueba(arete, cambios))).animal.id;
  const ficha = (id: string) => e.dependencias.hato.consultas.ficha(id);
  return { ...e, registrar: alta, fichaDe: ficha };
}

const YEGUA: Cambios = { especie: 'equino', categoria: 'yegua' };
const BURRO: Cambios = { especie: 'asnal', categoria: 'garanon', sexo: 'macho', proposito: 'reproductor' };
const OVEJA: Cambios = { especie: 'ovino', categoria: 'oveja' };

describe('la reproducción de otras especies', () => {
  it('la oveja servida pare tres corderos, que se destetan como borregos', async () => {
    const f = await finca(['bovino', 'ovino']);
    const oveja = await f.registrar('O-1', OVEJA);

    await f.servicio.ejecutar(operador, servicio(oveja, { fecha: '2027-03-01', toroExterno: 'Carnero ajeno' }));
    const crias = [cria('macho', 'C-1'), cria('hembra', 'C-2'), cria('hembra', 'C-3')];
    const nacido = await f.parto.ejecutar(operador, parto(oveja, { fecha: '2027-07-29', crias }));
    const destetado = await f.destetar.ejecutar(operador, nacido.crias[0]!.id, {
      fecha: '2027-10-12',
      pesoKg: null,
      metodoDelPeso: 'estimado',
    });

    expect(nacido.crias.map((c) => c.categoria)).toEqual(['cordero', 'cordera', 'cordera']);
    expect(destetado.categoria).toBe('borrego');
  });

  it('a la oveja no la sirve un toro, y a la mula no se le registra servicio', async () => {
    const f = await finca(['bovino', 'ovino', 'mular']);
    const oveja = await f.registrar('O-1', OVEJA);
    const mula = await f.registrar('M-1', { especie: 'mular', categoria: 'mula' });
    const conToro = f.servicio.ejecutar(operador, servicio(oveja, { toroId: f.toro, toroExterno: null }));

    await expect(conToro).rejects.toThrow(PadresDeOtraEspecie);
    await expect(f.servicio.ejecutar(operador, servicio(mula))).rejects.toThrow(EspecieSinReproduccion);
  });

  it('la cría de yegua con burro nace mula', async () => {
    const f = await finca(['equino', 'asnal', 'mular']);
    const yegua = await f.registrar('Y-1', YEGUA);
    const burro = await f.registrar('B-1', BURRO);
    const dado = await f.servicio.ejecutar(
      operador,
      servicio(yegua, { fecha: '2026-09-02', toroId: burro, toroExterno: null }),
    );

    const nacido = await f.parto.ejecutar(
      operador,
      parto(yegua, { fecha: '2027-08-08', servicioId: dado.servicio.id, crias: [cria('hembra', 'MU-1')] }),
    );

    expect(await f.fichaDe(nacido.crias[0]!.id)).toMatchObject({ especie: 'mular', categoria: 'muleto' });
  });

  it('sin manejar mulas, el parto de la yegua servida por un burro lo dice', async () => {
    const f = await finca(['equino', 'asnal']);
    const yegua = await f.registrar('Y-1', YEGUA);
    const burro = await f.registrar('B-1', BURRO);
    const dado = await f.servicio.ejecutar(operador, servicio(yegua, { toroId: burro, toroExterno: null }));

    const nacer = f.parto.ejecutar(
      operador,
      parto(yegua, { fecha: '2027-08-08', servicioId: dado.servicio.id, crias: [cria('hembra', 'MU-1')] }),
    );

    await expect(nacer).rejects.toThrow(EspecieNoHabilitada);
  });

  it.each(['aborto', 'nacido_muerto'] as const)('un %s de yegua con burro no pide manejar mulas', async (tipo) => {
    const f = await finca(['equino', 'asnal']);
    const yegua = await f.registrar('Y-1', YEGUA);
    const burro = await f.registrar('B-1', BURRO);
    const dado = await f.servicio.ejecutar(operador, servicio(yegua, { toroId: burro, toroExterno: null }));
    const perdida = { fecha: '2027-08-08', tipo, servicioId: dado.servicio.id, crias: [], criasMuertas: 1 };

    const anotado = await f.parto.ejecutar(operador, parto(yegua, perdida));

    expect(anotado.parto).toMatchObject({ tipo, criasVivas: 0 });
  });
});
