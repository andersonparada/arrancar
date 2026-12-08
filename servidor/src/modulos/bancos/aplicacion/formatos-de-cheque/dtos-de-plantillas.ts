import type {
  PlantillaParaLaCuentaDto,
  ResumenDeVersionDto,
  UsoDeVersionDto,
  VersionDePlantillaDto,
} from '../dto/plantilla-de-cheque.dto.js';
import type { UsoPorVersion } from '../puertos/repositorio-de-plantillas-de-cheque.js';
import type { VersionDePlantilla } from '../../dominio/formatos-de-cheque/version-de-plantilla.js';

const SIN_USO: UsoDeVersionDto = { cuentas: 0, formatos: 0, chequeras: 0, formatosProbados: 0, chequerasProbadas: 0 };

/** El uso de una versión; cero si nadie la usa. */
export function usoDe(usos: readonly UsoPorVersion[], clave: string, numero: number): UsoDeVersionDto {
  const encontrado = usos.find((uso) => uso.clave === clave && uso.numero === numero);
  if (!encontrado) return SIN_USO;
  const { cuentas, formatos, chequeras, formatosProbados, chequerasProbadas } = encontrado;
  return { cuentas, formatos, chequeras, formatosProbados, chequerasProbadas };
}

/**
 * El uso de toda la base: suma el de todas sus versiones, porque cada formato queda fijo en la que adoptó.
 * Una cuenta con formatos en dos versiones se cuenta en cada una.
 */
export function usoDeLaBase(usos: readonly UsoPorVersion[], clave: string): UsoDeVersionDto {
  const suma = { ...SIN_USO };
  for (const uso of usos.filter((u) => u.clave === clave)) {
    suma.cuentas += uso.cuentas;
    suma.formatos += uso.formatos;
    suma.chequeras += uso.chequeras;
    suma.formatosProbados += uso.formatosProbados;
    suma.chequerasProbadas += uso.chequerasProbadas;
  }
  return suma;
}

export function aResumen(version: VersionDePlantilla): ResumenDeVersionDto {
  const { clave, numero, accion, nombre, descripcion, huella, activa, motivo, creadaPor } = version;
  const creadaEn = version.creadaEn.toISOString();
  return { clave, numero, accion, nombre, descripcion, huella, activa, motivo, creadaEn, creadaPor };
}

export function aDetalle(version: VersionDePlantilla): VersionDePlantillaDto {
  return { ...aResumen(version), formato: version.formato };
}

/** Lo que ve una cuenta: sin autor ni uso (S-10). */
export function paraLaCuenta(version: VersionDePlantilla): PlantillaParaLaCuentaDto {
  const { clave, numero, nombre, descripcion, formato, huella, motivo } = version;
  return { clave, version: numero, nombre, descripcion, formato, huella, motivo };
}
