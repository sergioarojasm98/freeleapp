import { Injectable } from "@angular/core";
import { SnackbarComponent } from "../components/snackbar/snackbar.component";
import { MatSnackBar, MatSnackBarHorizontalPosition, MatSnackBarRef, MatSnackBarVerticalPosition } from "@angular/material/snack-bar";

export enum ToastLevel {
  info,
  warn,
  error,
  success,
}

@Injectable({ providedIn: "root" })
export class MessageToasterService {
  horizontalPosition: MatSnackBarHorizontalPosition = "left";
  verticalPosition: MatSnackBarVerticalPosition = "bottom";
  snackbarRef;

  constructor(private matSnackBar: MatSnackBar) {}

  /**
   * Show a toast message with different styles for different type of toast
   *
   * @param message - the message to show
   * @param type - the type of message from Toast Level
   * @param title - [optional]
   * @param link - [optional]
   */
  toast(message: string, type: ToastLevel, title?: string, link?: string): MatSnackBarRef<SnackbarComponent> {
    switch (type) {
      case ToastLevel.success:
        return this.openSnackBar(message, title, "toast-success");
      case ToastLevel.info:
        return this.openSnackBar(message, title, "toast-info");
      case ToastLevel.warn:
        return this.openSnackBar(message, title, "toast-warning");
      case ToastLevel.error:
        return this.openSnackBar(message, title ? title : "Invalid Action!", "toast-error", link);
      default:
        return this.openSnackBar(message, title, "toast-error");
    }
  }

  private openSnackBar(message: string, _: string, className: string, link?: string): MatSnackBarRef<SnackbarComponent> {
    if (this.snackbarRef) {
      this.snackbarRef.dismiss();
    }

    return (this.snackbarRef = this.matSnackBar.openFromComponent(SnackbarComponent, {
      data: { html: message, className, link },
      duration: className === "toast-error" ? 0 : 3000,
      panelClass: [className],
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
    }));
  }
}
