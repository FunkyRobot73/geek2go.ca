import { Component, NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { AboutComponent } from './pages/about/about.component';
import { ContactComponent } from './pages/contact/contact.component';
import { BlogComponent } from './pages/blog/blog.component';
import { GeekGalleryComponent } from './pages/geek-gallery/geek-gallery.component';
import { TechGalleryComponent } from './pages/tech-gallery/tech-gallery.component';
import { GalleryComponent } from './pages/gallery/gallery.component';
import { ItservicesService } from './services/itservices.service';
import { ServicesComponent } from './pages/services/services.component';
import { BlogSingleComponent } from './pages/blog-single/blog-single.component';
import { HardwareComponent } from './pages/hardware/hardware.component';

const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'about', component: AboutComponent },
  { path: 'contact', component: ContactComponent },
  { path: 'services', component: ServicesComponent },
  { path: 'blogs', component: BlogComponent },
  { path: 'gallery', component: GalleryComponent },
  { path: 'geek-gallery', component: GeekGalleryComponent },
  { path: 'social-gallery', component: TechGalleryComponent },
  { path: 'blog-single/:id', component: BlogSingleComponent },
  { path: 'hardware', component: HardwareComponent },
  { path: 'directory', loadComponent: () => import('./pages/directory/directory.component').then(m => m.DirectoryComponent) },
  { path: 'directory/join', loadComponent: () => import('./pages/directory-add/directory-add.component').then(m => m.DirectoryAddComponent) },
  { path: 'hall-of-fame', loadComponent: () => import('./pages/hall-of-fame/hall-of-fame.component').then(m => m.HallOfFameComponent) },
  { path: 'admin/directory', loadComponent: () => import('./pages/admin/directory-admin/directory-admin.component').then(m => m.DirectoryAdminComponent) },
  { path: 'admin/add-hall-of-fame', loadComponent: () => import('./pages/admin/add-hall-of-fame/add-hall-of-fame.component').then(m => m.AddHallOfFameComponent) },
  { path: '3d-printing', loadComponent: () => import('./pages/printing/printing.component').then(m => m.PrintingComponent) },
  { path: 'printing', redirectTo: '3d-printing' },
  { path: 'maple-leafs', loadComponent: () => import('./pages/maple-leafs/maple-leafs.component').then(m => m.MapleLeafsComponent) },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, {
    anchorScrolling: 'enabled',
    scrollPositionRestoration: 'enabled'
  })],
  exports: [RouterModule]
})
export class AppRoutingModule { }
