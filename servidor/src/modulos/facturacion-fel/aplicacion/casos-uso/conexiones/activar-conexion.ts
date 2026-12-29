import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { faltaPorConfirmar, CatalogoPorConfirmar } from '../../../dominio/catalogo-de-la-sat/catalogo.js';
import type { TipoDeDteEmitible } from '../../../dominio/catalogo-de-la-sat/tipos-de-dte.js';
import { ConexionNoDisponible, exigirPuedeActivarse, type Conexion } from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import type { CertificadoresDisponibles, NitDeLaEmpresa } from '../../puertos/servicios-de-conexion.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

type Dependencias = DependenciasDeConexion & {
  certificadores: CertificadoresDisponibles;
  nit: NitDeLaEmpresa;
  reloj: Reloj;
};

export class ActivarConexion {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws ConexionNoDisponible o CatalogoPorConfirmar según la puerta que no pase. */
  ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, nit, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirConexion(repositorio, conexionId);
      const nitDelEmisor = exigirPuedeActivarse(anterior, {
        faltanCredenciales: await this.faltantes(anterior),
        nitDeLaEmpresa: await nit.obtener(),
      });
      if (anterior.uso === 'operacion' && !anterior.esDePractica) {
        this.exigirPuertasDeOperacion(anterior, await this.dependencias.reloj.hoy(operador));
      }
      await repositorio.cambiar(conexionId, {
        estado: 'activa',
        nitDelEmisor,
        detenidaEn: null,
        motivoDeDetencion: null,
      });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexionId,
        accion: 'configurar',
        anterior,
      });
    });
  }

  private async faltantes({ id, certificador }: Conexion): Promise<string[]> {
    const { repositorio, certificadores } = this.dependencias;
    const guardadas = (await repositorio.credenciales(id)).map((una) => una.campo);
    const pedidas = certificadores.de(certificador)?.credenciales ?? [];
    return pedidas.filter((una) => !guardadas.includes(una.campo)).map((una) => una.etiqueta);
  }

  /** Lo no confirmado no factura de verdad (§4.1). Las conexiones de práctica y de pruebas no pasan por aquí. */
  private exigirPuertasDeOperacion({ certificador }: Conexion, dia: string): void {
    const { certificadores } = this.dependencias;
    const capacidades = certificadores.de(certificador)?.capacidades;
    const tipos = (capacidades?.tiposDte ?? []) as TipoDeDteEmitible[];
    const faltan = faltaPorConfirmar({ tipos, frases: [], dia });
    if (faltan.length > 0) throw new CatalogoPorConfirmar(faltan);
    if (!capacidades?.aprobadoParaOperacion) {
      throw new ConexionNoDisponible('Ese certificador todavía no está aprobado para facturar de verdad.');
    }
  }
}
