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
  'animales_en_lotes',
  'pesajes',
  'aplicaciones',
];
let cuenta: CuentaDePrueba;
let contexto: { empresaId: string; cuentaId: string; usuarioId: string; recursosAlcanceTotal: string[] };
let animalPropio: string;
let animalAjeno: string;
let localidadPropia: string;
let localidadAjena: string;
let lotePropio: string;
let loteAjeno: string;
let jornadaAjena: string;
let productoId: string;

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
  pesoAlAltaKg: '300',
});

const sembrarAnimal = async (cliente: ClienteApi, localidadId: string, arete: string): Promise<string> => {
  const id = (await cliente.post(RUTA, alta(localidadId, arete))).cuerpo.animal.id as string;
  const cambio = { campo: 'arete', nuevo: `${arete}-N`, motivo: 'perdida', fecha: '2026-09-10' };
  await cliente.post(`${RUTA}/${id}/cambios-de-identificacion`, cambio);
  await cliente.post('/api/ganaderia/aplicaciones', { animalId: id, fecha: '2026-09-15', productoId });
  return id;
};

const sembrarLote = async (localidadId: string, codigo: string, animalId: string): Promise<string> => {
  const datos = {
    codigo,
    nombre: codigo,
    localidadId,
    especie: 'bovino',
    finalidad: 'levante',
    fechaDeInicio: '2026-09-01',
  };
  const id = (await cuenta.propietario.post('/api/ganaderia/lotes', datos)).cuerpo.id as string;
  await cuenta.propietario.post(`/api/ganaderia/lotes/${id}/animales`, { animalIds: [animalId], fecha: '2026-09-11' });
  const pesaje = { fecha: '2026-09-20', cabezasPesadas: 1, pesoTotalKg: '310' };
  await cuenta.propietario.post(`/api/ganaderia/lotes/${id}/pesajes`, pesaje);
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
  const producto = { nombre: 'Ivermectina', tipo: 'desparasitante', diasDeRetiroDeLeche: 0, diasDeRetiroDeCarne: 28 };
  productoId = (await cuenta.propietario.post('/api/ganaderia/productos-sanitarios', producto)).cuerpo.id as string;
  localidadPropia = await crearLocalidadDePrueba(encargado, 'AIS-1');
  localidadAjena = await crearLocalidadDePrueba(cuenta.propietario, 'AIS-2');
  animalPropio = await sembrarAnimal(cuenta.propietario, localidadPropia, 'P1');
  animalAjeno = await sembrarAnimal(cuenta.propietario, localidadAjena, 'J1');
  lotePropio = await sembrarLote(localidadPropia, 'AIS-LP', animalPropio);
  loteAjeno = await sembrarLote(localidadAjena, 'AIS-LJ', animalAjeno);
  const jornada = { fecha: '2026-09-12', localidadId: localidadAjena, actividad: 'pesaje', responsable: 'Don Pedro' };
  jornadaAjena = (await cuenta.propietario.post('/api/ganaderia/jornadas', jornada)).cuerpo.id as string;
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
  animales_en_lotes: '(lote_id, desde)',
  pesajes: '(peso_kg, metodo, fecha)',
  aplicaciones: '(producto_id, fecha)',
};
const datosPorTabla: Record<string, () => string> = {
  categorias_de_animales: () => `'vaca', 'leche', 'manual', '2030-01-01'`,
  ubicaciones: () => `'${localidadPropia}', '2030-01-01'`,
  propiedades_de_animales: () => `'propio', 'manual', '2030-01-01'`,
  fierros_de_animales: () => `'Otro', '2030-01-01'`,
  cambios_de_identificacion: () => `'arete', 'X', 'Y', 'perdida', '2030-01-01'`,
  animales_en_lotes: () => `'${lotePropio}', '2030-01-01'`,
  pesajes: () => `'300', 'bascula', '2030-01-01'`,
  aplicaciones: () => `'${productoId}', '2030-01-01'`,
};

function columnasDeTabla(tabla: string): string {
  return valoresPorTabla[tabla]!.replace('(', '(empresa_id, animal_id, ');
}

function columnasDe(tabla: string, animalId: string): string {
  return `${columnasDeTabla(tabla)} values ('${cuenta.empresaId}', '${animalId}', ${datosPorTabla[tabla]!()})`;
}

describe('lotes y jornadas se aíslan por finca', () => {
  it('el encargado lee su lote y no el de otra finca', async () => {
    await comoEncargado(async (ejecutar) => {
      expect(await ejecutar(`select 1 from ganaderia.lotes where id = '${loteAjeno}'`)).toHaveLength(0);
      expect(await ejecutar(`select 1 from ganaderia.lotes where id = '${lotePropio}'`)).toHaveLength(1);
    });
  });

  it('no cambia ni inserta lotes ni jornadas de otra finca', async () => {
    const cambiar = `update ganaderia.lotes set nombre = 'X' where id = '${loteAjeno}' returning id`;
    const campos = '(empresa_id, codigo, nombre, localidad_id, especie, finalidad, fecha_de_inicio)';
    const lote = `insert into ganaderia.lotes ${campos} values ('${cuenta.empresaId}', 'AIS-X', 'X', '${localidadAjena}', 'bovino', 'levante', '2026-09-01')`;
    const jornada = `insert into ganaderia.jornadas (empresa_id, fecha, localidad_id, actividad, responsable) values ('${cuenta.empresaId}', '2026-09-12', '${localidadAjena}', 'pesaje', 'X')`;

    expect(await comoEncargado((ejecutar) => ejecutar(cambiar))).toHaveLength(0);
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(lote)))).toMatch(/row-level security/);
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(jornada)))).toMatch(/row-level security/);
  });

  it('no lee ni cambia la jornada de otra finca', async () => {
    await comoEncargado(async (ejecutar) => {
      expect(await ejecutar(`select 1 from ganaderia.jornadas where id = '${jornadaAjena}'`)).toHaveLength(0);
      const cambiar = `update ganaderia.jornadas set responsable = 'X' where id = '${jornadaAjena}' returning id`;
      expect(await ejecutar(cambiar)).toHaveLength(0);
    });
  });
});

describe('pesajes de lote se aíslan por finca', () => {
  it('el encargado lee los de su lote y no los de otra finca', async () => {
    await comoEncargado(async (ejecutar) => {
      expect(await ejecutar(`select 1 from ganaderia.pesajes_de_lote where lote_id = '${loteAjeno}'`)).toHaveLength(0);
      expect(await ejecutar(`select 1 from ganaderia.pesajes_de_lote where lote_id = '${lotePropio}'`)).toHaveLength(1);
    });
  });

  it('no cambia, borra ni inserta con el lote de otra finca', async () => {
    const cambiar = `update ganaderia.pesajes_de_lote set observaciones = 'X' where lote_id = '${loteAjeno}' returning id`;
    const borrar = `delete from ganaderia.pesajes_de_lote where lote_id = '${loteAjeno}' returning id`;
    const campos = '(empresa_id, lote_id, fecha, cabezas_pesadas, peso_total_kg)';
    const insertar = `insert into ganaderia.pesajes_de_lote ${campos} values ('${cuenta.empresaId}', '${loteAjeno}', '2030-01-01', 1, 300)`;

    expect(await comoEncargado((ejecutar) => ejecutar(cambiar))).toHaveLength(0);
    expect(await comoEncargado((ejecutar) => ejecutar(borrar))).toHaveLength(0);
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(insertar)))).toMatch(/row-level security/);
  });
});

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
