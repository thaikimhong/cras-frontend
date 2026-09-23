import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Public shell (header + footer) for signed-out pages such as /login. */
@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet],
  templateUrl: './auth-layout.html',
})
export class AuthLayout {
  protected readonly year = new Date().getFullYear();
}
