import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_REPORTES as RUTA, filasDelExcel, nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';
import {
  RUTA_DE_CONTEOS,
  abrirConteo,
  contarEnConteo,
  nuevoAnimalDeConteo,
  vacas,
} from './ganaderia-conteos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let fincaX: string;
let fincaY: string;
let trasladado: string;

const periodo = 'desde=2026-04-01&hasta=2026-04-30';
const consulta = (ruta: string, filtro = periodo) => cuenta.propietario.get(`${RUTA}/${ruta}?${filtro}`);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'ReportesCont', usuario: 'propietarioreportescont', modulos });
  fincaX = await crearLocalidadDePrueba(cuenta.propietario, 'RK-X');
  fincaY = await crearLocalidadDePrueba(cuenta.propietario, 'RK-Y');
});

describe('ganado ajeno: las cabezas-día para cobrar el pastaje', () => {
  let muerto: string;

  beforeAll(async () => {
    const ajeno = (propietario: string, fechaDeAlta: string, cambios: Record<string, unknown> = {}) =>
      nuevoAnimalDeReporte(cuenta, fincaX, { propiedad: 'de_tercero', propietario, fechaDeAlta, ...cambios });
    trasladado = await ajeno('Don Juan', '2026-03-15');
    muerto = await ajeno('Don Juan', '2026-03-01');
    await ajeno('Doña Rosa', '2026-04-16', {
      ...{ sexo: 'macho', categoria: 'ternero', fechaDeNacimiento: '2026-02-01' },
    });
    await nuevoAnimalDeReporte(cuenta, fincaX, { fechaDeAlta: '2026-01-10' });
    const traslado = await cuenta.propietario.post('/api/ganaderia/traslados', {
      fecha: '2026-04-11',
      animalIds: [trasladado],
      localidadDeDestinoId: fincaY,
    });
    expect(traslado.estado).toBe(201);
    const baja = await cuenta.propietario.post('/api/ganaderia/bajas', {
      ...{ animalId: muerto, fecha: '2026-04-21', tipo: 'muerte', causa: 'enfermedad' },
    });
    expect(baja.estado).toBe(201);
  });

  const fila = (cuerpo: { filas: Record<string, unknown>[] }, finca: string, propietario: string) =>
    cuerpo.filas.find((f) => f.localidadId === finca && f.propietario === propietario);

  it('un animal que cambia de finca se reparte por finca sin contar dos veces el día del cambio', async () => {
    const { cuerpo } = await consulta('ganado-ajeno');

    expect(cuerpo.dias).toBe(30);
    expect(fila(cuerpo, fincaX, 'Don Juan')).toMatchObject({ cabezas: 2, cabezasDia: 10 + 20 });
    expect(fila(cuerpo, fincaY, 'Don Juan')).toMatchObject({ cabezas: 1, cabezasDia: 20, cabezasMes: 0.67 });
  });

  it('cuenta el día de entrada y no el de la baja: el que murió el 21 suma hasta el 20', async () => {
    const { cuerpo } = await consulta('ganado-ajeno', 'desde=2026-04-01&hasta=2026-04-30&propietario=don juan');
    const detalle = fila(cuerpo, fincaX, 'Don Juan')?.animales as { animalId: string; cabezasDia: number }[];

    expect(detalle.find((a) => a.animalId === muerto)).toMatchObject({
      ...{ cabezasDia: 20, entrada: '2026-03-01', salida: '2026-04-21' },
    });
    expect(detalle.find((a) => a.animalId === trasladado)).toMatchObject({ cabezasDia: 10, salida: '2026-04-11' });
  });

  it('filtra por propietario, separa las crías al pie y suma el total', async () => {
    const rosa = await consulta('ganado-ajeno', 'desde=2026-04-01&hasta=2026-04-30&propietario=ROSA');
    const todo = await consulta('ganado-ajeno');

    expect(rosa.cuerpo.filas).toHaveLength(1);
    expect(rosa.cuerpo.filas[0]).toMatchObject({ cabezas: 1, cabezasDia: 15, criasAlPie: 15, cabezasMes: 0.5 });
    expect(rosa.cuerpo.filas[0].porCategoria).toEqual([{ categoria: 'ternero', cabezasDia: 15 }]);
    expect(todo.cuerpo.totalDeCabezasDia).toBe(10 + 20 + 20 + 15);
    expect(todo.cuerpo.totalDeCabezasMes).toBe(2.17);
    expect(todo.cuerpo.totalDeCriasAlPie).toBe(15);
  });

  it('en la finca de destino el animal propio no cuenta y el Excel lleva el detalle por animal', async () => {
    const excel = await cuenta.propietario.get(`${RUTA}/ganado-ajeno/exportar?${periodo}`);
    const { encabezados, filas } = await filasDelExcel(excel.cuerpo);

    expect(encabezados).toContain('Crías al pie (cabezas-día)');
    expect(filas.flat().filter((celda) => celda.startsWith('REP-')).length).toBeGreaterThanOrEqual(4);
  });
});

describe('conteo contra el sistema con cortes y faltantes', () => {
  it('muestra por categoría lo contado contra lo que tenía el sistema y al animal que no se vio', async () => {
    const finca = await crearLocalidadDePrueba(cuenta.propietario, 'RK-C');
    const [visto1, visto2, faltante] = [
      await nuevoAnimalDeConteo(cuenta, finca),
      await nuevoAnimalDeConteo(cuenta, finca),
      await nuevoAnimalDeConteo(cuenta, finca),
    ];
    for (let i = 0; i < 2; i++)
      await nuevoAnimalDeConteo(cuenta, finca, { sexo: 'macho', categoria: 'toro', proposito: 'reproductor' });
    const id = await abrirConteo(cuenta, finca);
    await contarEnConteo(cuenta.propietario, id, [vacas(2)]);
    await cuenta.propietario.put(`${RUTA_DE_CONTEOS}/${id}/animales`, { animalIds: [visto1, visto2] });
    expect((await cuenta.propietario.post(`${RUTA_DE_CONTEOS}/${id}/cierre`)).estado).toBeLessThan(300);

    const { estado, cuerpo } = await consulta('conteo-contra-el-sistema', `conteoId=${id}`);

    expect(estado).toBe(200);
    expect(cuerpo.cortes).toEqual([
      expect.objectContaining({
        categoria: 'toro',
        cabezasContadas: 0,
        cabezasEnSistema: 2,
        diferencia: -2,
        clase: 'faltante',
      }),
      expect.objectContaining({
        categoria: 'vaca',
        cabezasContadas: 2,
        cabezasEnSistema: 3,
        diferencia: -1,
        clase: 'faltante',
      }),
    ]);
    expect(cuerpo.faltantes).toHaveLength(3);
    expect(cuerpo.faltantes.map((f: { animalId: string }) => f.animalId)).toContain(faltante);
    expect(cuerpo.faltantes.map((f: { animalId: string }) => f.animalId)).not.toContain(visto1);
  });
});
