<script setup lang="ts">
import { UserPlus, Users } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { AYUDA_CORE, VACIOS_CORE } from '../ayuda';
import { propsDeVacio } from '../ayuda/vacio-de-lista';
import { usarSesion } from '../almacenes/sesion';
import BotonBase from '../componentes/BotonBase.vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import TarjetaDeUsuario from '../componentes/usuarios/TarjetaDeUsuario.vue';
import VentanaDeContrasena from '../componentes/usuarios/VentanaDeContrasena.vue';
import VentanaDeUsuario from '../componentes/usuarios/VentanaDeUsuario.vue';
import { nombreCompleto } from '../composables/usuarios/edicion-de-usuario';
import { usarCambioDeContrasena } from '../composables/usuarios/usar-cambio-de-contrasena';
import { usarEdicionDeUsuario } from '../composables/usuarios/usar-edicion-de-usuario';
import { usarUsuarios } from '../composables/usuarios/usar-usuarios';
import { VENTANAS_CORE } from '../textos';

const router = useRouter();
const sesion = usarSesion();
const { usuarios, roles, catalogo, cargando, cargar } = usarUsuarios();
const { edicion, empresas, puedeAsignar, esElMismo, errores, enviando, ...ventana } = usarEdicionDeUsuario(cargar);
const verPermisos = (id: string) => router.push({ name: 'usuario-permisos', params: { usuarioId: id } });
const contrasena = usarCambioDeContrasena();
const { cambio } = contrasena;
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_CORE.usuarios.titulo"
      :descripcion="VENTANAS_CORE.usuarios.descripcion"
      :ayuda="AYUDA_CORE.usuarios"
    >
      <BotonBase v-permiso="'usuarios.crear'" :icono="UserPlus" @click="ventana.abrir()">Nuevo usuario</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!usuarios.length"
      :icono="Users"
      v-bind="propsDeVacio(VACIOS_CORE.usuarios, sesion.puede('usuarios.crear'))"
      @accion="ventana.abrir()"
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="usuario in usuarios" :key="usuario.id">
        <TarjetaDeUsuario
          :usuario="usuario"
          :nombre="nombreCompleto(usuario)"
          :es-el-mismo="usuario.id === sesion.usuario?.id"
          @editar="ventana.abrir(usuario)"
          @permisos="verPermisos(usuario.id)"
          @cambiar-contrasena="contrasena.abrir(usuario)"
        />
      </li>
    </ul>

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
