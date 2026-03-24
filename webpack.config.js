const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const { getCertificatePath } = require("office-addin-dev-certs");

module.exports = async (env, options) => {
  const isDev = options.mode === "development";

  let httpsConfig = true;
  if (isDev) {
    try {
      const certPath = await getCertificatePath();
      httpsConfig = { key: certPath.key, cert: certPath.cert };
    } catch {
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
    resolve: { extensions: [".tsx", ".ts", ".js"] },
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
    ],
    devServer: {
      port: 3000,
      https: httpsConfig,
      headers: { "Access-Control-Allow-Origin": "*" },
    },
  };
};
