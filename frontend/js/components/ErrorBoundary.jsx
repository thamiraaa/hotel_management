import { Component } from "react";
import { Link } from "react-router-dom";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) console.error("HotelEase UI error", error);
  }

  render() {
    if (this.state.failed) {
      return <main className="page error-boundary" role="alert">
        <p className="eyebrow">A MOMENTARY INTERRUPTION</p>
        <h1>We couldn’t load this page.</h1>
        <p>Please return to the HotelEase home page and try again.</p>
        <Link className="button button-dark" to="/">Return home</Link>
      </main>;
    }
    return this.props.children;
  }
}
