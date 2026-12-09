import { and, desc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { violoLaUnicidadDe } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import {
  PlantillaDeChequeYaExiste,
  VersionDePlantillaDesactualizada,
} from '../../aplicacion/formatos-de-cheque/errores-de-plantillas.js';
import type {
  RepositorioDePlantillasDeCheque,
  UsoPorVersion,
} from '../../aplicacion/puertos/repositorio-de-plantillas-de-cheque.js';
import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import type {
  NuevaVersionDePlantilla,
  VersionDePlantilla,
} from '../../dominio/formatos-de-cheque/version-de-plantilla.js';
import { plantillasDeCheque, versionesDePlantillasDeCheque as versiones } from './plantillas-de-cheque.tablas.js';

type Fila = typeof versiones.$inferSelect;

const RESTRICCION_DE_BASE = 'plantillas_de_cheque_pkey';
const RESTRICCION_DE_VERSION = 'versiones_de_plantillas_de_cheque_pkey';

type FilaDeUso = {
  clave: string;
  numero: number;
  cuentas: number;
  formatos: number;
  chequeras: number;
  formatos_probados: number;
  chequeras_probadas: number;
};

function aVersion(fila: Fila): VersionDePlantilla {
  return { ...fila, formato: fila.formato as FormatoDeCheque };
}

/** Las bases de cheque de la instalación: lectura para todos, escritura solo en transacciones de superacceso (RLS). */
export class RepositorioDePlantillasDeChequeDrizzle implements RepositorioDePlantillasDeCheque {
  async existe(clave: ClaveDePlantilla): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ clave: plantillasDeCheque.clave })
      .from(plantillasDeCheque)
      .where(eq(plantillasDeCheque.clave, clave));
    return filas.length > 0;
  }

  async ultimaVersion(clave: ClaveDePlantilla): Promise<VersionDePlantilla | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(versiones)
      .where(eq(versiones.clave, clave))
      .orderBy(desc(versiones.numero))
      .limit(1);
    return fila ? aVersion(fila) : null;
  }

  async ultimasVersiones(): Promise<VersionDePlantilla[]> {
    const filas = await transaccionEnCurso()
      .selectDistinctOn([versiones.clave])
      .from(versiones)
      .orderBy(versiones.clave, desc(versiones.numero));
    return filas.map(aVersion);
  }

  async versiones(clave: ClaveDePlantilla): Promise<VersionDePlantilla[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(versiones)
      .where(eq(versiones.clave, clave))
      .orderBy(desc(versiones.numero));
    return filas.map(aVersion);
  }

  async version(clave: ClaveDePlantilla, numero: number): Promise<VersionDePlantilla | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(versiones)
      .where(and(eq(versiones.clave, clave), eq(versiones.numero, numero)));
    return fila ? aVersion(fila) : null;
  }

  async agregarBase(clave: ClaveDePlantilla): Promise<void> {
    try {
      await transaccionEnCurso().insert(plantillasDeCheque).values({ clave });
    } catch (error) {
      if (violoLaUnicidadDe(error, RESTRICCION_DE_BASE)) throw new PlantillaDeChequeYaExiste();
      throw error;
    }
  }

  async agregarVersion(version: NuevaVersionDePlantilla): Promise<void> {
    try {
      await transaccionEnCurso().insert(versiones).values(version);
    } catch (error) {
      if (violoLaUnicidadDe(error, RESTRICCION_DE_VERSION)) throw new VersionDePlantillaDesactualizada();
      throw error;
    }
  }

  async usoDeLasVersiones(): Promise<UsoPorVersion[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeUso>(
      sql`select * from bancos.uso_de_plantillas_de_cheque()`,
    );
    return rows.map((fila) => ({
      clave: fila.clave,
      numero: fila.numero,
      cuentas: fila.cuentas,
      formatos: fila.formatos,
      chequeras: fila.chequeras,
      formatosProbados: fila.formatos_probados,
      chequerasProbadas: fila.chequeras_probadas,
    }));
  }
}
