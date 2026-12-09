import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
const TABLAS_HIJAS = [
  'categorias_de_animales',
  'ubicaciones',
  'propiedades_de_animales',
  'fierros_de_animales',
  'cambios_de_identificacion',
];
let cuenta: CuentaDePrueba;
let contexto: { empresaId: string; cuentaId: string; usuarioId: string; recursosAlcanceTotal: string[] };
let animalPropio: string;
let animalAjeno: string;
let localidadPropia: string;

const alta = (localidadId: string, arete: string) => ({
  arete,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  fierroAjeno: 'Fierro X',
});

const sembrarAnimal = async (cliente: ClienteApi, localidadId: string, arete: string): Promise<string> => {
  const id = (await cliente.post(RUTA, alta(localidadId, arete))).cuerpo.animal.id as string;
  const cambio = { campo: 'arete', nuevo: `${arete}-N`, motivo: 'perdida', fecha: '2026-09-10' };
  await cliente.post(`${RUTA}/${id}/cambios-de-identificacion`, cambio);
  return id;
};

/** El mensaje de PostgreSQL: Drizzle envuelve el error y deja el original en `cause`. */
const rechazo = async (promesa: Promise<unknown>): Promise<string> => {
  try {
    await promesa;
  } catch (error) {
    const origen = (error as { cause?: Error }).cause ?? (error as Error);
    return origen.message;
  }
  return 'no se rechazó';
};

const comoEncargado = <T>(consulta: (ejecutar: (texto: string) => Promise<unknown[]>) => Promise<T>) =>
  enTransaccionSegura(contexto, (tx) => consulta(async (texto) => (await tx.execute(sql.raw(texto))).rows));

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Aislamiento', usuario: 'propietarioaisla', modulos });
  const permisos = [
    'ganaderia.animales.ver',
    'ganaderia.animales.crear',
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];
  const encargado = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Enc', apellidos: 'Aislado', permisos });
  const usuarioId = (await encargado.get('/api/sesion')).cuerpo.usuario.id as string;
  contexto = { empresaId: cuenta.empresaId, cuentaId: cuenta.cuentaId, usuarioId, recursosAlcanceTotal: [] };
  localidadPropia = await crearLocalidadDePrueba(encargado, 'AIS-1');
  const localidadAjena = await crearLocalidadDePrueba(cuenta.propietario, 'AIS-2');
  animalPropio = await sembrarAnimal(cuenta.propietario, localidadPropia, 'P1');
  animalAjeno = await sembrarAnimal(cuenta.propietario, localidadAjena, 'J1');
});

describe.each(TABLAS_HIJAS)('aislamiento por finca en %s', (tabla) => {
  it('lee solo las filas de los animales de su finca', async () => {
    await comoEncargado(async (ejecutar) => {
      expect(await ejecutar(`select 1 from ganaderia.${tabla} where animal_id = '${animalAjeno}'`)).toHaveLength(0);
      expect(await ejecutar(`select 1 from ganaderia.${tabla} where animal_id = '${animalPropio}'`)).not.toHaveLength(
        0,
      );
    });
  });

  it.skipIf(tabla === 'cambios_de_identificacion')('no cambia las filas del animal de otra finca', async () => {
    const cambiadas = await comoEncargado((ejecutar) =>
      ejecutar(
        `update ganaderia.${tabla} set actualizado_por = actualizado_por where animal_id = '${animalAjeno}' returning id`,
      ),
    );
    expect(cambiadas).toHaveLength(0);
  });

  it('no inserta con el animal de otra finca', async () => {
    const insertar = (animalId: string) => `insert into ganaderia.${tabla} ${columnasDe(tabla, animalId)}`;
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(insertar(animalAjeno))))).toMatch(/row-level security/);
  });
});

const valoresPorTabla: Record<string, string> = {
  categorias_de_animales: `(categoria, proposito, motivo, desde)`,
  ubicaciones: '(localidad_id, desde)',
  propiedades_de_animales: `(propiedad, motivo, desde)`,
  fierros_de_animales: `(fierro_ajeno, fecha)`,
  cambios_de_identificacion: `(campo, anterior, nuevo, motivo, fecha)`,
};
const datosPorTabla: Record<string, () => string> = {
  categorias_de_animales: () => `'vaca', 'leche', 'manual', '2030-01-01'`,
  ubicaciones: () => `'${localidadPropia}', '2030-01-01'`,
  propiedades_de_animales: () => `'propio', 'manual', '2030-01-01'`,
  fierros_de_animales: () => `'Otro', '2030-01-01'`,
  cambios_de_identificacion: () => `'arete', 'X', 'Y', 'perdida', '2030-01-01'`,
};

function columnasDeTabla(tabla: string): string {
  return valoresPorTabla[tabla]!.replace('(', '(empresa_id, animal_id, ');
}

function columnasDe(tabla: string, animalId: string): string {
  return `${columnasDeTabla(tabla)} values ('${cuenta.empresaId}', '${animalId}', ${datosPorTabla[tabla]!()})`;
}

describe('cambios_de_identificacion solo se agrega', () => {
  it('no deja cambiar ni borrar ni a su propia finca', async () => {
    const cambiar = `update ganaderia.cambios_de_identificacion set nuevo = 'Z' where animal_id = '${animalPropio}'`;
    const borrar = `delete from ganaderia.cambios_de_identificacion where animal_id = '${animalPropio}'`;
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(cambiar)))).toMatch(/permission denied/);
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(borrar)))).toMatch(/permission denied/);
  });
});

describe('animales: pares de especie y categoría', () => {
  it('rechaza una categoría que no es de la especie', async () => {
    const insertar = comoPropietario(
      `insert into ganaderia.animales (empresa_id, arete, especie, sexo, proposito, categoria, localidad_id, origen, fecha_de_alta)
       values ($1, 'PAR-1', 'bovino', 'hembra', 'cria', 'cerda', $2, 'inventario_inicial', '2026-09-01')`,
      [cuenta.empresaId, localidadPropia],
    );
    expect(await rechazo(insertar)).toMatch(/animales_categoria_de_la_especie/);
  });
});
