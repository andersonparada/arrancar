import { Rol } from '../../../autorizacion/dominio/rol.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../compartido/dominio/errores.js';
import { crearSiHayTexto } from '../../../compartido/dominio/objeto-valor.js';
import { Correo } from '../../../compartido/dominio/objetos-valor/correo.js';
import type { CifradorDeContrasenas } from '../../../identidad/aplicacion/puertos/cifrador-de-contrasenas.js';
import type { RepositorioUsuarios } from '../../../identidad/aplicacion/puertos/repositorio-usuarios.js';
import { NombreDeUsuario } from '../../../identidad/dominio/nombre-de-usuario.js';
import { Usuario } from '../../../identidad/dominio/usuario.js';
import { Cuenta } from '../../dominio/cuenta.js';
import type { CuentaDadaDeAltaDto, SolicitudDeAlta } from '../dto/cuenta.dto.js';
import type { CatalogoDeModulos } from '../puertos/catalogo-de-modulos.js';
import type { PropietarioDelAlta } from '../puertos/repositorio-cuentas.js';
import type { PiezasDeAlta, TransaccionDeAlta } from '../puertos/transaccion-de-alta.js';

export class FaltaLaContrasenaDelPropietario extends DatoInvalido {
  readonly codigo = 'falta_la_contrasena_del_propietario';

  constructor() {
    super('Indique la contraseña inicial del propietario.', [
      { campo: 'propietario.contrasena', mensaje: 'Obligatoria para un usuario nuevo.' },
    ]);
  }
}

export class SoporteNoEsPropietario extends ReglaDeNegocioInfringida {
  readonly codigo = 'soporte_no_es_propietario';

  constructor() {
    super('El usuario de soporte no puede ser propietario de una cuenta. Escriba el de una persona de la empresa.');
  }
}

export class UsuarioDeOtraEmpresaSinSerPropietario extends ReglaDeNegocioInfringida {
  readonly codigo = 'usuario_de_otra_empresa_sin_ser_propietario';

  constructor() {
    super(
      'Este usuario ya trabaja en otra cuenta donde soporte no lo puede recuperar. Cree un usuario nuevo para esta.',
    );
  }
}

interface Dependencias {
  catalogo: CatalogoDeModulos;
  usuariosExistentes: RepositorioUsuarios;
  cifrador: CifradorDeContrasenas;
  transaccion: TransaccionDeAlta;
}

/** El dueño: uno que ya existe (de otra cuenta) o los datos para crearlo. */
type Propietario = { existente: Usuario } | { hashContrasena: string };

function resumenDe(dueno: Usuario, propietario: Propietario): CuentaDadaDeAltaDto['propietario'] {
  return {
    id: dueno.id.valor,
    usuario: dueno.instantanea().nombreDeUsuario.valor,
    existente: 'existente' in propietario,
  };
}

/**
 * El alta termina cuando este cambia su contraseña (SOP-1c). A quien ya era usuario se le pide al entrar a la cuenta
 * nueva, porque soporte no la conoce y así solo él puede terminarla.
 */
function delAlta(dueno: Usuario, propietario: Propietario): PropietarioDelAlta {
  return { usuarioId: dueno.id.valor, yaExistia: 'existente' in propietario };
}

/**
 * Da de alta a un suscriptor (patrón Facade): la cuenta, su primera empresa, el
 * rol Propietario, el usuario dueño y los módulos contratados, en una sola
 * transacción. Solo soporte la usa; por eso aquí sí se reutiliza un usuario
 * existente si se escribe su nombre (alguien que ya es dueño de otra cuenta).
 */
export class DarDeAltaCuenta {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @param usuarioDeSoporte quien da de alta (queda como autor de lo creado); nulo en la siembra.
   * @throws ModuloDesconocido o FaltanDependenciasDelModulo si algún módulo no se puede contratar.
   * @throws FaltaLaContrasenaDelPropietario si el propietario es nuevo y no trae contraseña.
   */
  async ejecutar(solicitud: SolicitudDeAlta, usuarioDeSoporte: string | null = null): Promise<CuentaDadaDeAltaDto> {
    this.exigirModulosContratables(solicitud.modulos);
    const propietario = await this.propietarioDe(solicitud.propietario);
    const cuenta = Cuenta.registrar(solicitud.nombreCuenta);
    const origen = { cuentaId: cuenta.id.valor, usuarioId: usuarioDeSoporte };
    return this.dependencias.transaccion.ejecutar(origen, async (piezas) => {
      await this.exigirRecuperable(piezas, propietario);
      const alta = await this.registrar(piezas, { solicitud, propietario, cuenta });
      await this.nombrarDueno(piezas, alta, { solicitud, usuarioDeSoporte });
      return alta;
    });
  }

  /** Solo soporte nombra dueños: sin usuario (siembra sin soporte) no se nombra a nadie. */
  private async nombrarDueno(
    { duenos }: PiezasDeAlta,
    { empresa, propietario }: CuentaDadaDeAltaDto,
    { solicitud, usuarioDeSoporte }: { solicitud: SolicitudDeAlta; usuarioDeSoporte: string | null },
  ): Promise<void> {
    const { propietarioEsElDueno, motivoDeDueno } = solicitud;
    if (!propietarioEsElDueno || !motivoDeDueno || !usuarioDeSoporte) return;
    const nombramiento = { empresaId: empresa.id, usuarioId: propietario.id, motivo: motivoDeDueno };
    await duenos.nombrar({ ...nombramiento, designadoPor: usuarioDeSoporte });
  }

  /**
   * Abrirle otra cuenta a alguien que soporte no puede recuperar en las que ya tiene lo sacaría de la anulación del
   * fin del alta y lo dejaría sin quien le restablezca la contraseña (SOP-1c). Una cuenta a nombre de soporte se
   * quedaría sin propietario del alta, y cualquiera con acceso total podría terminarla.
   */
  private async exigirRecuperable({ recuperables }: PiezasDeAlta, propietario: Propietario): Promise<void> {
    if (!('existente' in propietario)) return;
    if (propietario.existente.esSuperacceso) throw new SoporteNoEsPropietario();
    const puede = await recuperables.puedeAbrirseleOtraCuenta(propietario.existente.id.valor);
    if (!puede) throw new UsuarioDeOtraEmpresaSinSerPropietario();
  }

  private exigirModulosContratables(modulos: string[]): void {
    const { catalogo } = this.dependencias;
    const activos = catalogo.activos(modulos);
    for (const modulo of modulos) catalogo.exigirQueSePuedaActivar(modulo, activos);
  }

  private async propietarioDe({ usuario, contrasena }: SolicitudDeAlta['propietario']): Promise<Propietario> {
    const existente = usuario
      ? await this.dependencias.usuariosExistentes.buscarPorNombre(NombreDeUsuario.crear(usuario))
      : null;
    if (existente) return { existente };
    if (!contrasena) throw new FaltaLaContrasenaDelPropietario();
    return { hashContrasena: await this.dependencias.cifrador.cifrar(contrasena) };
  }

  private async registrar(
    piezas: PiezasDeAlta,
    { solicitud, propietario, cuenta }: { solicitud: SolicitudDeAlta; propietario: Propietario; cuenta: Cuenta },
  ): Promise<CuentaDadaDeAltaDto> {
    // El dueño va antes: la cuenta nace apuntando a él.
    const dueno =
      'existente' in propietario ? propietario.existente : await this.crearDueno(piezas, solicitud, propietario);
    await piezas.cuentas.agregar(cuenta, delAlta(dueno, propietario));
    const empresa = await piezas.empresa.registrar(cuenta.id.valor, solicitud.empresa);
    const rol = Rol.propietario(cuenta.id);
    await piezas.roles.agregar(rol);
    await piezas.empresa.darAccesoAlPropietario({
      cuentaId: cuenta.id.valor,
      empresaId: empresa.id,
      usuarioId: dueno.id.valor,
      rolId: rol.id.valor,
    });
    await this.contratarModulos(piezas, cuenta, solicitud.modulos);
    return {
      cuenta: { id: cuenta.id.valor, nombre: cuenta.instantanea().nombre },
      empresa,
      propietario: resumenDe(dueno, propietario),
    };
  }

  private async crearDueno(
    { usuarios, asignador }: PiezasDeAlta,
    { propietario }: SolicitudDeAlta,
    { hashContrasena }: { hashContrasena: string },
  ): Promise<Usuario> {
    const dueno = Usuario.registrar({
      nombreDeUsuario: await asignador.paraNuevo(propietario),
      nombres: propietario.nombres,
      apellidos: propietario.apellidos,
      correo: crearSiHayTexto(propietario.correo, Correo.crear),
      hashContrasena,
      debeCambiarContrasena: true,
    });
    await usuarios.agregar(dueno);
    return dueno;
  }

  /** Los esenciales no se contratan: siempre están activos. */
  private async contratarModulos({ cuentas }: PiezasDeAlta, cuenta: Cuenta, modulos: string[]): Promise<void> {
    const contratables = modulos.filter((modulo) => !this.dependencias.catalogo.esEsencial(modulo));
    for (const modulo of contratables) await cuentas.contratar(cuenta.id, modulo);
  }
}
