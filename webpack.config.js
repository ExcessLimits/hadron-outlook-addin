const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const webpack = require("webpack");

module.exports = async (env, options) => {
  const isDev = options.mode === "development";

  const fs = require("fs");
  const os = require("os");
  const certDir = `${os.homedir()}/.office-addin-dev-certs`;
  let httpsConfig = true;
  if (isDev) {
    const keyPath = `${certDir}/localhost.key`;
    const certPath = `${certDir}/localhost.crt`;
    if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
      httpsConfig = { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
    } else {
      console.log("No dev certs found — run: npm run certs");
    }
  }

  return {
    entry: { taskpane: "./src/taskpane/index.tsx" },
    output: {
      path: path.resolve(__dirname, "dist"),
      filename: "[name].js",
      clean: true,
    },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: {
        shared: path.resolve(__dirname, "shared"),
      },
    },
    module: {
      rules: [
        { test: /\.tsx?$/, use: "ts-loader", exclude: /node_modules/ },
        { test: /\.css$/, use: ["style-loader", "css-loader"] },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        filename: "taskpane.html",
        template: "./src/taskpane/index.html",
        chunks: ["taskpane"],
      }),
      new CopyWebpackPlugin({
        patterns: [
          { from: "assets", to: "assets", noErrorOnMissing: true },
        ],
      }),
      new webpack.DefinePlugin({
        API_BASE_URL: JSON.stringify(
          isDev ? "http://localhost:7071/api" : "/api"
        ),
      }),
    ],
    devServer: {
      port: 3000,
      https: httpsConfig,
      headers: { "Access-Control-Allow-Origin": "*" },
    },
  };
};
