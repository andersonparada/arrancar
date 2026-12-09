import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import type {
  NuevaVersionDePlantilla,
  VersionDePlantilla,
} from '../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { UsoDeVersionDto } from '../dto/plantilla-de-cheque.dto.js';

/** El uso de una versión de una base. */
export interface UsoPorVersion extends UsoDeVersionDto {
  clave: ClaveDePlantilla;
  numero: number;
}

/** Las bases de cheque de la instalación y sus versiones (`bancos.plantillas_de_cheque`); solo crece. */
export interface RepositorioDePlantillasDeCheque {
  existe(clave: ClaveDePlantilla): Promise<boolean>;
  /** La versión vigente de la base; `null` si no existe. */
  ultimaVersion(clave: ClaveDePlantilla): Promise<VersionDePlantilla | null>;
  /** La versión vigente de cada base, por clave. */
  ultimasVersiones(): Promise<VersionDePlantilla[]>;
  /** Toda la historia de una base, de la más nueva a la más vieja. */
  versiones(clave: ClaveDePlantilla): Promise<VersionDePlantilla[]>;
  version(clave: ClaveDePlantilla, numero: number): Promise<VersionDePlantilla | null>;
  agregarBase(clave: ClaveDePlantilla): Promise<void>;
  /** @throws VersionDePlantillaDesactualizada si otra publicación tomó ese número primero. */
  agregarVersion(version: NuevaVersionDePlantilla): Promise<void>;
  /** Lo calcula la base (función `security definer`): solo conteos. */
  usoDeLasVersiones(): Promise<UsoPorVersion[]>;
}
