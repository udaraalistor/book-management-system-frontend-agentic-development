import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** The shell: the app header above the routed page. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
