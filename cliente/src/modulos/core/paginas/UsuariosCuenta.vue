<script setup lang="ts">
import { UserPlus, Users } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { AYUDA_CORE, VACIOS_CORE } from '../ayuda';
import { propsDeVacio } from '../ayuda/vacio-de-lista';
import { usarSesion } from '../almacenes/sesion';
import BotonBase from '../componentes/BotonBase.vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import AvisoDeSoporte from '../componentes/usuarios/AvisoDeSoporte.vue';
import ListaDeUsuarios from '../componentes/usuarios/ListaDeUsuarios.vue';
import VentanaDeContrasena from '../componentes/usuarios/VentanaDeContrasena.vue';
import VentanaDeUsuario from '../componentes/usuarios/VentanaDeUsuario.vue';
import { nombreCompleto } from '../composables/usuarios/edicion-de-usuario';
import { avisoDeUsuarios, soloRecupera } from '../composables/usuarios/lo-que-puede-soporte';
import { usarCambioDeContrasena } from '../composables/usuarios/usar-cambio-de-contrasena';
import { usarEdicionDeUsuario } from '../composables/usuarios/usar-edicion-de-usuario';
import { usarUsuarios } from '../composables/usuarios/usar-usuarios';
import { VENTANAS_CORE } from '../textos';

const router = useRouter();
const sesion = usarSesion();
const { usuarios, roles, catalogo, alta, cargando, cargar } = usarUsuarios();
const soporteLimitado = computed(() => soloRecupera(alta.value));
const { edicion, empresas, puedeAsignar, esElMismo, errores, enviando, ...ventana } = usarEdicionDeUsuario(cargar);
const verPermisos = (id: string) => router.push({ name: 'usuario-permisos', params: { usuarioId: id } });
const contrasena = usarCambioDeContrasena(cargar);
const { cambio } = contrasena;
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_CORE.usuarios.titulo"
      :descripcion="VENTANAS_CORE.usuarios.descripcion"
      :ayuda="AYUDA_CORE.usuarios"
    >
      <BotonBase
        v-if="!cargando && !soporteLimitado"
        v-permiso="'usuarios.crear'"
        :icono="UserPlus"
        @click="ventana.abrir()"
      >
        Nuevo usuario
      </BotonBase>
    </EncabezadoPagina>

    <AvisoDeSoporte :lineas="cargando ? [] : avisoDeUsuarios(alta)" />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!usuarios.length"
      :icono="Users"
      v-bind="propsDeVacio(VACIOS_CORE.usuarios, !soporteLimitado && sesion.puede('usuarios.crear'))"
      @accion="ventana.abrir()"
    />
    <ListaDeUsuarios
      v-else
      :usuarios="usuarios"
      :alta="alta"
      :yo-id="sesion.usuario?.id"
      @editar="ventana.abrir"
      @permisos="verPermisos($event.id)"
      @cambiar-contrasena="contrasena.abrir"
    />

    <VentanaDeUsuario
      v-model="edicion"
      :empresas="empresas"
      :roles="roles"
      :catalogo="catalogo"
      :puede-asignar="puedeAsignar"
      :es-el-mismo="esElMismo"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="ventana.guardar"
      @escribir-usuario="ventana.escribirUsuario"
    />
    <VentanaDeContrasena
      v-model:contrasena="cambio.contrasena"
      v-model:contrasena-actual="cambio.contrasenaActual"
      v-model:motivo="cambio.motivo"
      :pide-motivo="contrasena.pideMotivo.value"
      :recuperacion="soporteLimitado && !contrasena.esLaPropia.value"
      :pide-la-actual="contrasena.esLaPropia.value"
      :abierta="cambio.abierta"
      :nombre="cambio.usuario ? nombreCompleto(cambio.usuario) : ''"
      :errores="contrasena.errores.value"
      :enviando="contrasena.enviando.value"
      @cerrar="cambio.abierta = false"
      @guardar="contrasena.guardar"
    />
  </div>
</template>
